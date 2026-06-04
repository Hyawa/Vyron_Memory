import * as Phaser from 'phaser';
import { GameState } from '@vyron/memory-engine';
import { CONFIG } from '../../core/config/constants.js';
import { Card } from '../objects/Card.js';
import ComboFeedback from '../systems/visual/ComboFeedback.js';
import ToastManager from '../../services/toast/ToastManager.js';
import AudioManager from '../../services/audio/AudioManager.js';
import { SinglePlayerController } from '../controllers/SinglePlayerController.js';
import { resolveGameResult, RESULT_MESSAGES } from '../adapters/GameEngineAdapter.js';

const ensureOddPairs = (pairs: number) => (pairs % 2 === 0 ? pairs + 1 : pairs);

export class SinglePlayerScene extends Phaser.Scene {
  private controller!: SinglePlayerController;

  private cardObjects: Map<string, Card> = new Map();
  private playerScoreText!: Phaser.GameObjects.Text;
  private botScoreText!: Phaser.GameObjects.Text;
  private currentPlayerText!: Phaser.GameObjects.Text;
  private combo!: ComboFeedback;

  private gridCols = 6;
  private gridRows = 3;
  private pairsCount = 0;
  private totalCards = 0;

  private animating = false;
  private tickTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super({ key: 'SinglePlayerScene' });
  }

  create() {
    this.cameras.main.setBackgroundColor(CONFIG.COLORS.BACKGROUND);
    AudioManager.init(this);
    AudioManager.playBgm('gameplay_theme');

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      AudioManager.playBgm('menu_theme');
      this.tickTimer?.remove();
    }, this);

    this.pairsCount = ensureOddPairs(9);
    this.totalCards = this.pairsCount * 2;
    this.calculateGridDimensions();

    this.combo = new ComboFeedback();
    this.cardObjects = new Map();
    this.animating = false;

    this.buildHUD();

    this.controller = new SinglePlayerController({ pairsCount: this.pairsCount });

    this.controller.onUpdate((state) => this.applyState(state));

    this.controller.onBot((action) => {
      console.log(`[Scene] onBot recebido. Ação:`, action);
      if (action.type === 'idle') return;

      this.time.delayedCall(1500, () => {
        this.controller.executeBotFlip(action.cardId);
      });
    });

    this.createGrid();
    this.controller.startGame();

    this.tickTimer = this.time.addEvent({
      delay: 500,
      loop: true,
      callback: () => {
        if (!this.controller.isFinished()) {
          this.controller.tick();
        }
      },
    });
  }

  private buildHUD() {
    this.playerScoreText = this.add.text(50, 20, 'Jogador: 0', {
      fontSize: '32px',
      color: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });

    this.botScoreText = this.add
      .text(this.scale.width - 50, 20, 'Bot: 0', {
        fontSize: '32px',
        color: '#ffffff',
        fontFamily: 'Arial',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0);

    this.currentPlayerText = this.add
      .text(this.scale.width / 2, 20, 'Sua vez!', {
        fontSize: '32px',
        color: '#4caf50',
        fontFamily: 'Arial',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0);

    const backBtn = this.add
      .text(this.scale.width / 2, this.scale.height - 50, 'VOLTAR', {
        fontSize: '36px',
        color: '#ffffff',
        backgroundColor: '#e36387',
        padding: { x: 30, y: 15 },
        fontFamily: 'Arial',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    backBtn.setInteractive({ useHandCursor: true });
    backBtn.on('pointerdown', () => this.scene.start('MainMenu'));
    backBtn.on('pointerover', () => backBtn.setBackgroundColor('#ff789f'));
    backBtn.on('pointerout', () => backBtn.setBackgroundColor('#e36387'));
  }

  private calculateGridDimensions() {
    const maxWidth = this.scale.width - 40;
    const cardWidthWithSpacing = CONFIG.CARD_WIDTH + CONFIG.CARD_SPACING;
    this.gridCols = Math.floor(maxWidth / cardWidthWithSpacing);
    this.gridCols = Math.max(4, Math.min(this.gridCols, 8));
    this.gridRows = Math.ceil(this.totalCards / this.gridCols);
    const gridWidth =
      this.gridCols * CONFIG.CARD_WIDTH + (this.gridCols - 1) * CONFIG.CARD_SPACING;
    if (gridWidth > maxWidth) {
      CONFIG.CARD_SPACING = Math.max(5, CONFIG.CARD_SPACING - 2);
    }
  }

  private createGrid() {
    const state = this.controller.getState();

    const gridWidth =
      this.gridCols * CONFIG.CARD_WIDTH + (this.gridCols - 1) * CONFIG.CARD_SPACING;
    const gridHeight =
      this.gridRows * CONFIG.CARD_HEIGHT + (this.gridRows - 1) * CONFIG.CARD_SPACING;
    const startX = (this.scale.width - gridWidth) / 2 + CONFIG.CARD_WIDTH / 2;
    const startY = (this.scale.height - gridHeight) / 2 + CONFIG.CARD_HEIGHT / 2;
    const adjustedStartY = Math.max(startY, 100 + CONFIG.CARD_HEIGHT / 2);

    state.cards.forEach((cardState, index) => {
      const col = index % this.gridCols;
      const row = Math.floor(index / this.gridCols);
      const x = startX + col * (CONFIG.CARD_WIDTH + CONFIG.CARD_SPACING);
      const y = adjustedStartY + row * (CONFIG.CARD_HEIGHT + CONFIG.CARD_SPACING);

      const pairIndex = parseInt(cardState.pairId.split('_')[1], 10);
      const symbol = CONFIG.SYMBOLS[pairIndex];

      const card = new Card(this, x, y, symbol, index);
      card.on('pointerdown', () => this.handleCardClick(cardState.id));
      this.cardObjects.set(cardState.id, card);
    });
  }

  private handleCardClick(engineCardId: string) {
    if (this.animating) {
      console.log(`[Scene] ❌ Clique ignorado: Scene está travada esperando animação`);
      return;
    }
    this.controller.selectCard(engineCardId);
  }

  private applyState(state: GameState) {
    console.log(`[Scene] applyState renderizando fase: '${state.phase}'.`);
    
    this.renderScore(state);
    this.renderTurnIndicator(state);
    this.renderCards(state);

    // 🎯 O SEGREDO ESTÁ AQUI: Lê o estado puro das cartas para entender o mismatch!
    const unmatchedFlipped = state.cards.filter(c => c.faceUp && !c.matched);

    if (state.phase === 'checking' && unmatchedFlipped.length === 2 && !this.animating) {
      console.log(`[Scene] Gatilho de erro detectado. 2 cartas viradas e erradas. Iniciando delay...`);
      this.triggerMismatchDelay();
    } else if (state.phase === 'playing') {
      if (this.animating) console.log(`[Scene] Fase voltou para 'playing', destravando inputs`);
      this.animating = false;
    }

    if (state.phase === 'finished') {
      this.renderGameOver(state);
    }
  }

  private renderScore(state: GameState) {
    const playerScore = state.players[0]?.score ?? 0;
    const botScore = state.players[1]?.score ?? 0;
    this.playerScoreText.setText(`Jogador: ${playerScore}`);
    this.botScoreText.setText(`Bot: ${botScore}`);
  }

  private renderTurnIndicator(state: GameState) {
    const isPlayerTurn = this.controller.isPlayerTurn();
    if (state.phase === 'finished') {
      this.currentPlayerText.setText('Fim de jogo!').setColor('#ffffff');
      return;
    }
    if (isPlayerTurn) {
      this.currentPlayerText.setText('Sua vez!').setColor('#4caf50');
    } else {
      this.currentPlayerText.setText('Vez do Bot...').setColor('#f44336');
    }
  }

  private renderCards(state: GameState) {
    state.cards.forEach((cardState) => {
      const card = this.cardObjects.get(cardState.id);
      if (!card) return;

      // 1. Primeiro, garantimos que a carta vai executar a animação de virar (Flip)
      if (cardState.faceUp && !card.isFlipped) {
        card.flip();
      } else if (!cardState.faceUp && card.isFlipped && !card.isMatched) {
        card.flipBack();
      }

      // 2. Se a carta formou par, aplicamos o match, MAS com um pequeno delay!
      // Isso dá tempo da animação de flip acontecer na tela antes da carta sumir/brilhar.
      if (cardState.matched && !card.isMatched && !card.getData('isMatching')) {
        card.setData('isMatching', true); // Trava para não criar timers duplicados
        
        this.time.delayedCall(400, () => {
          card.match();
        });
      }
    });
  }

  private triggerMismatchDelay() {
    this.animating = true; // Trava inputs do jogador

    const combo = this.controller.getPlayerCombo();
    if (combo > 1) {
      ToastManager.show('Combo perdido', 'warning', 1200);
      AudioManager.playSfx('error_toast');
    }

    this.time.delayedCall(1000, () => {
      console.log(`[Scene] Delay concluído. Informando a engine para virar as cartas...`);
      this.controller.confirmMismatch();
    });
  }

  private renderGameOver(state: GameState) {
    if (this.children.getByName('game_over_text')) return;

    const result = resolveGameResult(state);
    const message = RESULT_MESSAGES[result];

    if (result === 'player_win') AudioManager.playSfx('victory');
    else if (result === 'bot_win') AudioManager.playSfx('defeat');

    this.time.delayedCall(1000, () => {
      this.add
        .text(this.scale.width / 2, this.scale.height / 2, message, {
          fontSize: '84px',
          color: '#4caf50',
          fontStyle: 'bold',
          fontFamily: 'Arial',
          stroke: '#000000',
          strokeThickness: 8,
        })
        .setOrigin(0.5)
        .setName('game_over_text');

      const restartBtn = this.add
        .text(
          this.scale.width / 2,
          this.scale.height / 2 + 100,
          'JOGAR NOVAMENTE',
          {
            fontSize: '36px',
            color: '#ffffff',
            backgroundColor: '#e36387',
            padding: { x: 30, y: 15 },
            fontFamily: 'Arial',
            fontStyle: 'bold',
          },
        )
        .setOrigin(0.5);

      restartBtn.setInteractive({ useHandCursor: true });
      restartBtn.on('pointerdown', () => this.scene.restart());
      restartBtn.on('pointerover', () => restartBtn.setBackgroundColor('#ff789f'));
      restartBtn.on('pointerout', () => restartBtn.setBackgroundColor('#e36387'));
    });
  }
}