import {
  createEngine,
  MemoryGameEngine
} from '@vyron/memory-engine';

import type {
  GameState,
  CardState
} from '@vyron/memory-engine';

import { CONFIG } from '../../core/config/constants.js';

const PLAYER_ID = 'player';
const BOT_ID = 'bot';

const PLAYER_INDEX = 0;
const BOT_INDEX = 1;

export type SinglePlayerConfig = {
  pairsCount: number;
  pointsPerMatch?: number;
  comboMultiplier?: number;
  botDelayMs?: number;
};

export type BotAction =
  | { type: 'flip'; cardId: string }
  | { type: 'idle' };

export class SinglePlayerController {
  private engine: MemoryGameEngine;
  private readonly config: Required<SinglePlayerConfig>;

  private onStateChange: ((state: GameState) => void) | null = null;
  private onBotTurn: ((action: BotAction) => void) | null = null;

  // 🧠 MEMÓRIA DO BOT: Armazena apenas o que ele já viu (cardId -> pairId)
  private botMemory: Record<string, string> = {};

  constructor(config: SinglePlayerConfig) {
    this.config = {
      pointsPerMatch: 1,
      comboMultiplier: 1,
      botDelayMs: 1500,
      ...config,
    };

    const cards = this.buildDeck(config.pairsCount);

    this.engine = createEngine({
      matchId: `sp_${Date.now()}`,
      players: [{ id: PLAYER_ID }, { id: BOT_ID }],
      cards,
      config: {
        pointsPerMatch: this.config.pointsPerMatch,
        comboMultiplier: this.config.comboMultiplier,
        turnTimeoutMs: null,
      },
    });
  }

  startGame(): void {
    console.log('[Controller] Iniciando o jogo...');
    this.botMemory = {}; // Limpa a memória
    this.engine.startGame(Date.now());
    this.emit();
    
    if (!this.engine.isPlayerTurn(PLAYER_ID)) {
      console.log('[Controller] O Bot foi sorteado para começar.');
      this.scheduleBotTurn();
    }
  }

  tick(): void {
    this.engine.tick(Date.now());
    this.emit();
  }

  reset(): void {
    this.botMemory = {};
    this.engine.reset();
    this.emit();
  }

  selectCard(cardId: string): boolean {
    console.log(`[Controller] selectCard intent recebida: ${cardId}`);
    const state = this.engine.getState();

    if (state.phase !== 'playing') {
      console.log(`[Controller] ❌ Clique ignorado. Fase atual não é 'playing' (é '${state.phase}')`);
      return false;
    }
    if (!this.engine.isPlayerTurn(PLAYER_ID)) {
      console.log(`[Controller] ❌ Clique ignorado. Não é o turno do jogador.`);
      return false;
    }

    const flipResult = this.engine.flip(cardId);
    console.log(`[Controller] Resultado do flip na engine:`, flipResult);

    if (!flipResult.success) return false;

    if (flipResult.state.phase === 'checking') {
      console.log(`[Controller] Fase mudou para 'checking'. Acionando resolveChecking()...`);
      this.resolveChecking();
    } else {
      this.emit();
    }

    return true;
  }

  getState(): GameState {
    return this.engine.getState();
  }

  getPlayerScore(): number {
    return this.engine.getState().players[PLAYER_INDEX]?.score ?? 0;
  }

  getBotScore(): number {
    return this.engine.getState().players[BOT_INDEX]?.score ?? 0;
  }

  getPlayerCombo(): number {
    return this.engine.getState().players[PLAYER_INDEX]?.combo ?? 0;
  }

  isPlayerTurn(): boolean {
    return this.engine.isPlayerTurn(PLAYER_ID);
  }

  isFinished(): boolean {
    return this.engine.getPhase() === 'finished';
  }

  getElapsedSeconds(): number {
    return this.engine.getElapsedSeconds();
  }

  onUpdate(cb: (state: GameState) => void): void {
    this.onStateChange = cb;
  }

  onBot(cb: (action: BotAction) => void): void {
    this.onBotTurn = cb;
  }

  private resolveChecking(): void {
    const pairResult = this.engine.checkPair();
    console.log(`[Controller] resolveChecking() -> checkPair retornou: ${pairResult.matched ? 'MATCH' : 'MISMATCH'}`);

    if (pairResult.matched) {
      const endResult = this.engine.evaluateEndGame(Date.now());
      this.emit();

      if (!endResult.finished && !this.engine.isPlayerTurn(PLAYER_ID)) {
        console.log(`[Controller] Par correto do Bot. Ele mantém o turno.`);
        this.scheduleBotTurn();
      }
    } else {
      console.log(`[Controller] Mismatch. Emitindo estado para a Scene animar o erro.`);
      this.emit();
    }
  }

  confirmMismatch(): void {
    console.log(`[Controller] confirmMismatch() chamado pela Scene.`);
    const result = this.engine.mismatch();
    if (!result.success) return;

    this.engine.nextTurn();
    console.log(`[Controller] nextTurn() acionado. Novo turno é do jogador? ${this.engine.isPlayerTurn(PLAYER_ID)}`);
    this.emit();

    if (!this.engine.isPlayerTurn(PLAYER_ID)) {
      this.scheduleBotTurn();
    }
  }

  private scheduleBotTurn(): void {
    console.log(`[Controller] scheduleBotTurn() acionado.`);
    const action = this.decideBotAction();
    console.log(`[Controller] Ação decidida pelo bot:`, action);
    this.onBotTurn?.(action);
  }

  /**
   * Atualiza a memória do bot observando as cartas que estão viradas na mesa.
   */
  private updateBotMemory(state: GameState): void {
    state.cards.forEach(card => {
      if (card.faceUp && !card.matched) {
        // Se a carta ainda não tá na memória, o bot tem 70% de chance de gravar
        if (!this.botMemory[card.id]) {
          const lembro = Math.random() < 0.10; // 70% de chance de memorizar
          if (lembro) {
            this.botMemory[card.id] = card.pairId;
          }
        }
      }
    });
  }

  private decideBotAction(): BotAction {
    const state = this.engine.getState();
    const unmatched = state.cards.filter(c => !c.matched && !c.faceUp);

    if (unmatched.length === 0) return { type: 'idle' };

    const flippedCard = state.cards.find(c => c.faceUp && !c.matched);

    // SITUAÇÃO 1: Bot já virou a 1ª carta. Ele tem a 2ª na memória?
    if (flippedCard) {
      const knownPairId = Object.keys(this.botMemory).find(
        id => this.botMemory[id] === flippedCard.pairId && id !== flippedCard.id
      );

      // Só vira se a carta conhecida ainda não foi pareada e está virada pra baixo
      if (knownPairId && unmatched.some(c => c.id === knownPairId)) {
        console.log(`[Controller] 🧠 Bot lembrou do par na memória: ${knownPairId}`);
        return { type: 'flip', cardId: knownPairId };
      }
    } 
    // SITUAÇÃO 2: Bot vai virar a 1ª carta do turno. Ele tem um par completo na memória?
    else {
      const memoryCards = Object.keys(this.botMemory).filter(id => unmatched.some(c => c.id === id));
      
      const pairCounts: Record<string, string[]> = {};
      memoryCards.forEach(id => {
        const pId = this.botMemory[id];
        if (!pairCounts[pId]) pairCounts[pId] = [];
        pairCounts[pId].push(id);
      });

      const knownPair = Object.values(pairCounts).find(ids => ids.length === 2);
      if (knownPair) {
        console.log(`[Controller] 🧠 Bot sabe onde tem um par completo na mesa: ${knownPair[0]}`);
        return { type: 'flip', cardId: knownPair[0] };
      }
    }

    // SITUAÇÃO 3: Chute. O bot vai priorizar chutar cartas que ele ainda não viu.
    const unknownCards = unmatched.filter(c => !this.botMemory[c.id]);
    const pool = unknownCards.length > 0 ? unknownCards : unmatched;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    
    console.log(`[Controller] 🎲 Bot está chutando: ${pick.id}`);
    return { type: 'flip', cardId: pick.id };
  }

  executeBotFlip(cardId: string): void {
    console.log(`[Controller] executeBotFlip() acionado para a carta: ${cardId}`);
    const state = this.engine.getState();
    
    if (state.phase !== 'playing') {
      console.log(`[Controller] ❌ Bot bloqueado: fase não é playing (é ${state.phase})`);
      return;
    }
    if (this.engine.isPlayerTurn(PLAYER_ID)) {
      console.log(`[Controller] ❌ Bot bloqueado: é o turno do jogador.`);
      return;
    }

    const flipResult = this.engine.flip(cardId);
    if (!flipResult.success) return;

    if (flipResult.state.phase === 'checking') {
      console.log(`[Controller] Bot completou as 2 cartas. Resolvendo checking...`);
      this.resolveChecking();
    } else {
      this.emit();
      console.log(`[Controller] Bot virou a 1ª carta. Agendando a 2ª...`);
      this.scheduleBotTurn();
    }
  }

  private buildDeck(pairsCount: number): CardState[] {
    const symbols = CONFIG.SYMBOLS.slice(0, pairsCount) as string[];
    const cards: CardState[] = [];

    symbols.forEach((symbol, i) => {
      const pairId = `pair_${i}`;
      cards.push(
        { id: `card_${i}_a`, pairId, faceUp: false, matched: false, locked: false },
        { id: `card_${i}_b`, pairId, faceUp: false, matched: false, locked: false },
      );
    });

    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }

    return cards;
  }

  private emit(): void {
    const state = this.engine.getState();
    this.updateBotMemory(state); // O bot grava na memória tudo o que está visível na mesa
    this.onStateChange?.(state);
  }

  static get PLAYER_ID() { return PLAYER_ID; }
  static get BOT_ID() { return BOT_ID; }
}