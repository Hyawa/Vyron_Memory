/**
 * opcodeHandler.ts
 *
 * Router central de mensagens recebidas do servidor Nakama.
 *
 * Responsabilidades:
 * - Receber ServerMessage já parseada do SocketManager
 * - Encaminhar para MatchStateSync via handle()
 * - Disparar callbacks opcionais de UI/Scene (injeção de dependências)
 * - Logar eventos relevantes para debug
 *
 * Regras:
 * - NÃO conter lógica de jogo
 * - NÃO importar Phaser
 * - NÃO acoplado a nenhuma Scene específica
 * - Apenas roteamento + despacho de callbacks
 */

import {
  OpCode,
  ServerMessage,
  MatchReadyMessage,
  MatchStateMessage,
  FlipCardResultMessage,
  TurnChangeMessage,
  MatchOverMessage,
  ErrorMessage,
  MatchStateDTO,
} from '../types/protocol.types';
import { MatchStateSync } from '../../game/state/MatchState';

// ─────────────────────────────────────────────────────────────────
// Tipos de callbacks — injeção de dependências para a Scene/UI
// ─────────────────────────────────────────────────────────────────

/**
 * Callbacks opcionais registrados pela Scene ou sistema externo.
 * O handler invoca esses callbacks DEPOIS de atualizar o sync,
 * para que a Scene reaja a eventos específicos além do state update.
 */
export type OpcodeHandlerCallbacks = {
  /** Partida pronta, estado inicial recebido. */
  onMatchReady?: (state: MatchStateDTO) => void;

  /** Flip rejeitado pelo servidor. */
  onFlipRejected?: (cardId: string, reason: FlipCardResultMessage['reason']) => void;

  /** Turno mudou. */
  onTurnChange?: (currentPlayerIndex: number, currentPlayerId: string) => void;

  /** Partida encerrada. */
  onMatchOver?: (winnerId: string | null, finalScores: Record<string, number>) => void;

  /** Erro de protocolo recebido. */
  onError?: (code: number, message: string) => void;
};

// ─────────────────────────────────────────────────────────────────
// OpcodeHandler
// ─────────────────────────────────────────────────────────────────

export class OpcodeHandler {
  private readonly sync: MatchStateSync;
  private callbacks: OpcodeHandlerCallbacks = {};

  constructor(sync: MatchStateSync, callbacks?: OpcodeHandlerCallbacks) {
    this.sync = sync;
    if (callbacks) {
      this.callbacks = callbacks;
    }
  }

  /**
   * Registra ou substitui callbacks após a construção.
   * Útil quando a Scene é criada depois do handler.
   */
  setCallbacks(callbacks: Partial<OpcodeHandlerCallbacks>): void {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  clearCallbacks(): void {
    this.callbacks = {};
  }

  // ─── Ponto de entrada central ────────────────────────────────

  /**
   * Recebe qualquer ServerMessage e roteia para o handler correto.
   * Chamado pelo SocketManager após desserialização.
   */
  handle(message: ServerMessage): void {
    // Sempre alimentar o sync primeiro — é a fonte de verdade
    this.sync.handle(message);

    // Depois despachar callbacks específicos de evento
    switch (message.opCode) {
      case OpCode.MATCH_READY:
        this.onMatchReady(message as MatchReadyMessage);
        break;

      case OpCode.MATCH_STATE:
        this.onMatchState(message as MatchStateMessage);
        break;

      case OpCode.FLIP_CARD_RESULT:
        this.onFlipCardResult(message as FlipCardResultMessage);
        break;

      case OpCode.TURN_CHANGE:
        this.onTurnChange(message as TurnChangeMessage);
        break;

      case OpCode.MATCH_OVER:
        this.onMatchOver(message as MatchOverMessage);
        break;

      case OpCode.ERROR:
        this.onError(message as ErrorMessage);
        break;

      default: {
        // TypeScript exhaust check — garante que todos os opcodes são tratados
        const _exhaustive: never = message;
        console.warn('[OpcodeHandler] OpCode desconhecido recebido:', _exhaustive);
      }
    }
  }

  // ─── Handlers individuais ────────────────────────────────────

  private onMatchReady(message: MatchReadyMessage): void {
    console.info('[OpcodeHandler] MATCH_READY — partida iniciada', {
      matchId: message.state.matchId,
      totalPairs: message.state.totalPairs,
      players: message.state.players.map((p) => p.id),
    });
    this.callbacks.onMatchReady?.(message.state);
  }

  private onMatchState(message: MatchStateMessage): void {
    console.debug('[OpcodeHandler] MATCH_STATE — snapshot recebido', {
      tick: message.state.tick,
      phase: message.state.phase,
    });
    // Sem callback específico: o sync já notificou os listeners via subscribe()
  }

  private onFlipCardResult(message: FlipCardResultMessage): void {
    if (message.accepted) {
      console.debug('[OpcodeHandler] FLIP_CARD_RESULT — aceito', {
        cardId: message.cardId,
        tick: message.state?.tick,
      });
      // Estado já aplicado pelo sync — listeners da Scene serão notificados
    } else {
      console.warn('[OpcodeHandler] FLIP_CARD_RESULT — rejeitado', {
        cardId: message.cardId,
        reason: message.reason,
      });
      this.callbacks.onFlipRejected?.(message.cardId, message.reason);
    }
  }

  private onTurnChange(message: TurnChangeMessage): void {
    console.debug('[OpcodeHandler] TURN_CHANGE', {
      currentPlayerIndex: message.currentPlayerIndex,
      currentPlayerId: message.currentPlayerId,
    });
    this.callbacks.onTurnChange?.(
      message.currentPlayerIndex,
      message.currentPlayerId,
    );
  }

  private onMatchOver(message: MatchOverMessage): void {
    console.info('[OpcodeHandler] MATCH_OVER', {
      winnerId: message.winnerId,
      finalScores: message.finalScores,
    });
    this.callbacks.onMatchOver?.(message.winnerId, message.finalScores);
  }

  private onError(message: ErrorMessage): void {
    console.error(`[OpcodeHandler] ERROR ${message.code}: ${message.message}`);
    this.callbacks.onError?.(message.code, message.message);
  }
}

// ─────────────────────────────────────────────────────────────────
// Factory helper
// ─────────────────────────────────────────────────────────────────

/**
 * Cria um OpcodeHandler já conectado ao sync fornecido.
 * Callbacks podem ser registrados depois via setCallbacks().
 */
export function createOpcodeHandler(
  sync: MatchStateSync,
  callbacks?: OpcodeHandlerCallbacks,
): OpcodeHandler {
  return new OpcodeHandler(sync, callbacks);
}