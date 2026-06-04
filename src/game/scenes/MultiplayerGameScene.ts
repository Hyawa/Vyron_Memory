import * as Phaser from 'phaser';
import { CONFIG } from '../../core/config/constants.js';
import { Card } from '../objects/Card.js';
import ComboFeedback from '../systems/visual/ComboFeedback.js';
import ToastManager from '../../services/toast/ToastManager.js';
import AudioManager from '../../services/audio/AudioManager.js';
import { MatchStateSync } from '../state/MatchState';
import { SocketManager } from '../../network/nakama/SocketManager';
import { MatchStateDTO, CardDTO, PlayerDTO } from '../../network/types/protocol.types';

// ─────────────────────────────────────────────────────────────────
// Mapeamento de pairId → símbolo visual
// A Scene é a única responsável por esse mapeamento.
// O servidor nunca envia símbolos — só IDs de par.
// ─────────────────────────────────────────────────────────────────

const SYMBOL_MAP: Record<string, string> = {
  pair_0:  '🚀',
  pair_1:  '👾',
  pair_2:  '⭐',
  pair_3:  '🛰️',
  pair_4:  '🌌',
  pair_5:  '🌎',
  pair_6:  '🔭',
  pair_7:  '📡',
  pair_8:  '☄️',
  pair_9:  '🔵',
  pair_10: '🎮',
  pair_11: '🏆',
  pair_12: '✨',
  pair_13: '🔥',
  pair_14: '❄️',
  pair_15: '⚡',
};

// ─────────────────────────────────────────────────────────────────
// Dados passados via scene.start('MultiplayerGame', data)
// ─────────────────────────────────────────────────────────────────

type MultiplayerGameInitData = {
  matchId: string;
  playerId: string;       // ID do jogador local nesta sessão
  sync: MatchStateSync;
  socketManager: SocketManager;
};

// ─────────────────────────────────────────────────────────────────
// Scene
// ─────────────────────────────────────────────────────────────────

export class MultiplayerGame extends Phaser.Scene {
  // ── Injetados via init() ──────────────────────────────────────
  private matchId!: string;
  private playerId!: string;
  private sync!: MatchStateSync;
  private socketManager!: SocketManager;

  // ── Objetos Phaser ────────────────────────────────────────────
  private cards: Card[] = [];
  private cardByEngineId: Map<string, Card> = new Map();   // engineCardId → Card
  private headerText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private combo!: ComboFeedback;

  // ── Flags de controle visual ──────────────────────────────────
  private gameOverShown = false;
  private isSendingMove = false;
  private resultElements: Phaser.GameObjects.GameObject[] = [];

  // ── Unsubscribe do sync ───────────────────────────────────────
  private unsubscribeSync: (() => void) | null = null;

  constructor() {
    super({ key: 'MultiplayerGame' });
  }

  // ─── Init — chamado a cada scene.start() ─────────────────────

  init(data: MultiplayerGameInitData) {
    if (!data.matchId || !data.sync || !data.socketManager || !data.playerId) {
      console.error('[MultiplayerGame] init — dados obrigatórios ausentes', data);
      this.scene.start('MultiplayerLobby');
      return;
    }

    this.matchId       = data.matchId;
    this.playerId      = data.playerId;
    this.sync          = data.sync;
    this.socketManager = data.socketManager;

    // Reset de estado visual entre partidas
    this.cards          = [];
    this.cardByEngineId = new Map();
    this.gameOverShown  = false;
    this.isSendingMove  = false;
    this.resultElements = [];
    this.unsubscribeSync = null;
  }

  // ─── Create ──────────────────────────────────────────────────

  create() {
    this.cameras.main.setBackgroundColor(CONFIG.COLORS.BACKGROUND);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);

    AudioManager.init(this);
    AudioManager.playBgm('gameplay_theme');

    this.buildHUD();
    this.combo = new ComboFeedback();

    // Registrar callback de erro do socket (feedback de UI)
    this.socketManager.setOnError((code, message) => {
      console.error(`[MultiplayerGame] Erro socket ${code}: ${message}`);
      ToastManager.show(`Erro: ${message}`, 'error', 3000);
    });

    // ── Conectar ao sync — ponto central de toda renderização ──
    // subscribe() notifica imediatamente se já tem estado (reconexão).
    this.unsubscribeSync = this.sync.subscribe((state) => {
      this.renderFromState(state);
    });

    // Se ainda não tem estado, exibir mensagem de espera
    if (!this.sync.isReady()) {
      this.headerText.setText('Aguardando início da partida...');
    }
  }

  // ─── Renderização principal ───────────────────────────────────

  /**
   * Único ponto de entrada de renderização.
   * Chamado automaticamente pelo sync sempre que o servidor
   * atualiza o estado. A Scene nunca decide — só desenha.
   */
  private renderFromState(state: MatchStateDTO): void {
    // Criar grid na primeira vez que o estado chega
    if (this.cards.length === 0) {
      this.createGrid(state.cards);
    }

    this.renderCards(state);
    this.updateHud(state);

    if (state.phase === 'finished' && !this.gameOverShown) {
      this.time.delayedCall(600, () => this.showResult(state));
    }
  }

  // ─── Grid ────────────────────────────────────────────────────

  /**
   * Cria os objetos Card do Phaser usando as cartas do estado inicial.
   * Chamado apenas uma vez — quando o primeiro estado chega do servidor.
   */
  private createGrid(engineCards: CardDTO[]): void {
    const totalCards = engineCards.length;
    const gridCols   = Math.ceil(Math.sqrt(totalCards));
    const gridRows   = Math.ceil(totalCards / gridCols);
    const gridWidth  = gridCols * CONFIG.CARD_WIDTH  + (gridCols - 1) * CONFIG.CARD_SPACING;
    const gridHeight = gridRows * CONFIG.CARD_HEIGHT + (gridRows - 1) * CONFIG.CARD_SPACING;
    const startX     = (this.scale.width  - gridWidth)  / 2 + CONFIG.CARD_WIDTH  / 2;
    const startY     = Math.max(118, (this.scale.height - gridHeight) / 2 + CONFIG.CARD_HEIGHT / 2);

    engineCards.forEach((cardState, index) => {
      const col = index % gridCols;
      const row = Math.floor(index / gridCols);
      const x   = startX + col * (CONFIG.CARD_WIDTH  + CONFIG.CARD_SPACING);
      const y   = startY + row * (CONFIG.CARD_HEIGHT + CONFIG.CARD_SPACING);

      // Símbolo visual mapeado pelo pairId — nunca vem do servidor
      const symbol = SYMBOL_MAP[cardState.pairId] ?? '❓';

      const card = new Card(this, x, y, symbol, index);
      card.setDepth(1);
      card.on('pointerdown', () => this.handleCardClick(cardState.id));

      this.cards.push(card);
      this.cardByEngineId.set(cardState.id, card);
    });
  }

  // ─── Render Cards ────────────────────────────────────────────

  /**
   * Sincroniza o estado visual de cada carta com o GameState.
   * Não toma decisões — apenas reflete o que o servidor enviou.
   */
  private renderCards(state: MatchStateDTO): void {
    state.cards.forEach((cardState) => this.syncCard(cardState));
  }

  private syncCard(cardState: CardDTO): void {
    const card = this.cardByEngineId.get(cardState.id);
    if (!card) return;

    const wasMatched = !!card.isMatched;

    card.isMatched = cardState.matched;
    card.isFlipped = cardState.faceUp || cardState.matched;

    // Aplicar estado visual — usa setFlipped se disponível, fallback manual
    if (typeof (card as any).setFlipped === 'function') {
      (card as any).setFlipped(card.isFlipped);
    } else {
      if ((card as any).cardBack)    (card as any).cardBack.setVisible(!card.isFlipped);
      if ((card as any).cardFront)   (card as any).cardFront.setVisible(card.isFlipped);
      if ((card as any).symbolImage) (card as any).symbolImage.setVisible(card.isFlipped);
    }

    card.alpha = cardState.matched ? 0.6 : 1;

    // Carta bloqueada (esperando resolução do par) — não interativa
    card.disableInteractive();
    if (!cardState.matched && !cardState.locked) {
      card.setInteractive({ useHandCursor: true });
    }

    // Feedback de match: só na transição false → true
    if (cardState.matched && !wasMatched) {
      if (typeof card.match === 'function') card.match();
      ToastManager.show('+1 Par!', 'success', 900);
      const sfxOptions = ['pair_match_01_', 'pair_match_02_', 'pair_match_03_'];
      AudioManager.playSfx(sfxOptions[Math.floor(Math.random() * sfxOptions.length)]);
    }
  }

  // ─── HUD ─────────────────────────────────────────────────────

  private buildHUD(): void {
    this.headerText = this.add.text(
      this.scale.width / 2, 18,
      'Sincronizando partida...',
      { fontSize: '28px', color: '#ffffff', fontFamily: 'Arial', fontStyle: 'bold' }
    ).setOrigin(0.5, 0).setDepth(20);

    this.scoreText = this.add.text(
      40, 24, '',
      { fontSize: '22px', color: '#d7e8ff', fontFamily: 'Arial' }
    ).setDepth(20);

    this.timerText = this.add.text(
      this.scale.width - 40, 24, '',
      { fontSize: '24px', color: '#86f7a5', fontFamily: 'Arial', fontStyle: 'bold' }
    ).setOrigin(1, 0).setDepth(20);

    this.statusText = this.add.text(
      this.scale.width / 2, 64, '',
      { fontSize: '20px', color: '#86bbd8', fontFamily: 'Arial' }
    ).setOrigin(0.5, 0).setDepth(20);

    const forfeitButton = this.add.text(
      this.scale.width / 2, this.scale.height - 42,
      'DESISTIR',
      {
        fontSize: '24px', color: '#ffffff',
        backgroundColor: '#e36387',
        padding: { x: 24, y: 10 },
        fontFamily: 'Arial', fontStyle: 'bold'
      }
    ).setOrigin(0.5).setDepth(20);

    forfeitButton.setInteractive({ useHandCursor: true });
    forfeitButton.on('pointerdown', () => this.forfeit());
  }

  private updateHud(state: MatchStateDTO): void {
    const you      = state.players.find((p) => p.id === this.playerId);
    const opponent = state.players.find((p) => p.id !== this.playerId);
    const isMyTurn = state.players[state.currentPlayerIndex]?.id === this.playerId;

    const yourName  = you?.displayName      ?? 'Você';
    const oppName   = opponent?.displayName ?? 'Oponente';
    const yourScore = you?.score            ?? 0;
    const oppScore  = opponent?.score       ?? 0;

    this.scoreText.setText(`${yourName} ${yourScore}  x  ${oppScore} ${oppName}`);

    switch (state.phase) {
      case 'waiting':
        this.headerText.setText('Aguardando início...');
        this.statusText.setText('');
        this.timerText.setText('');
        break;

      case 'finished':
        this.headerText.setText('Partida finalizada');
        this.statusText.setText('');
        this.timerText.setText('');
        break;

      default: {
        const elapsedSec = Math.floor(state.elapsedTimeMs / 1000);
        this.timerText.setText(`${elapsedSec}s`);
        this.headerText.setText(isMyTurn ? 'Sua vez' : 'Vez do oponente');
        this.statusText.setText(
          isMyTurn ? 'Escolha uma carta.' : 'Aguardando jogada do oponente.'
        );
      }
    }
  }

  // ─── Input ───────────────────────────────────────────────────

  /**
   * Clique do jogador numa carta.
   * Apenas envia intenção ao servidor — não toca no estado local.
   */
  private handleCardClick(engineCardId: string): void {
    const state = this.sync.getState();
    if (!state) return;

    // Fase não aceita input
    if (state.phase !== 'playing') return;

    // Não é a vez do jogador local
    if (state.players[state.currentPlayerIndex]?.id !== this.playerId) return;

    // Carta bloqueada ou já matched (dupla verificação além do disableInteractive)
    const cardDTO = this.sync.getCardById(engineCardId);
    if (!cardDTO || cardDTO.matched || cardDTO.locked || cardDTO.faceUp) return;

    // Já enviando move — aguardar resposta do servidor
    if (this.isSendingMove) return;

    this.isSendingMove = true;
    this.socketManager.sendFlipCard(engineCardId);

    // Libera para novo envio após resposta do servidor via subscribe
    // O sync notificará renderFromState que vai chamar syncCard
    // que vai atualizar card.isFlipped — não precisamos fazer nada aqui
    this.time.delayedCall(300, () => {
      this.isSendingMove = false;
    });
  }

  // ─── Forfeit ─────────────────────────────────────────────────

  private forfeit(): void {
    if (this.gameOverShown) return;
    const confirmed = window.confirm('Desistir da partida?');
    if (!confirmed) return;
    this.socketManager.leaveMatch();
    this.scene.start('MultiplayerLobby');
  }

  // ─── Game Over ───────────────────────────────────────────────

  private showResult(state: MatchStateDTO): void {
    if (this.gameOverShown) return;
    this.gameOverShown = true;

    const youWon = state.winnerId === this.playerId;
    const you    = state.players.find((p) => p.id === this.playerId);

    AudioManager.playSfx(youWon ? 'victory' : 'defeat');

    const overlay = this.add.rectangle(
      this.scale.width / 2, this.scale.height / 2,
      this.scale.width, this.scale.height,
      0x040218, 0.88
    ).setDepth(40);

    const title = this.add.text(
      this.scale.width / 2, this.scale.height / 2 - 110,
      youWon ? 'VITÓRIA' : 'DERROTA',
      {
        fontSize: '72px',
        color: youWon ? '#86f7a5' : '#ff789f',
        fontFamily: 'Arial',
        fontStyle: 'bold',
      }
    ).setOrigin(0.5).setDepth(41);

    const yourScore = you?.score ?? 0;
    const rewards = this.add.text(
      this.scale.width / 2, this.scale.height / 2,
      `Pares: ${yourScore}`,
      {
        fontSize: '30px',
        color: '#ffffff',
        fontFamily: 'Arial',
        align: 'center',
        lineSpacing: 14,
      }
    ).setOrigin(0.5).setDepth(41);

    const backButton = this.add.text(
      this.scale.width / 2, this.scale.height / 2 + 120,
      'VOLTAR AO LOBBY',
      {
        fontSize: '28px',
        color: '#ffffff',
        backgroundColor: '#e36387',
        padding: { x: 28, y: 12 },
        fontFamily: 'Arial',
        fontStyle: 'bold',
      }
    ).setOrigin(0.5).setDepth(41);

    backButton.setInteractive({ useHandCursor: true });
    backButton.on('pointerdown', () => this.scene.start('MultiplayerLobby'));

    this.resultElements = [overlay, title, rewards, backButton];
  }

  // ─── Shutdown ────────────────────────────────────────────────

  private shutdown(): void {
    // Cancelar subscription para não receber callbacks após shutdown
    this.unsubscribeSync?.();
    this.unsubscribeSync = null;

    AudioManager.playBgm('menu_theme');
  }
}