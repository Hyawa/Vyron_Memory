/**
 * SocketManager.ts
 *
 * Responsabilidades:
 * - Manter conexão WebSocket com o servidor Nakama
 * - Desserializar mensagens recebidas (NakamaMatchData → ServerMessage)
 * - Encaminhar mensagens para MatchStateSync
 * - Enviar ações do jogador (intenções) para o servidor
 * - NÃO conter lógica de jogo
 */

import type { Client, Session, Socket, MatchData } from '@heroiclabs/nakama-js';
import {
  OpCode,
  NakamaMatchData,
  ServerMessage,
  FlipCardPayload,
  LeaveMatchPayload,
  MatchReadyMessage,
  MatchStateMessage,
  FlipCardResultMessage,
  TurnChangeMessage,
  MatchOverMessage,
  ErrorMessage,
} from '../types/protocol.types.js';
import { MatchStateSync } from '../../game/state/MatchState';

// ─────────────────────────────────────────────────────────────────
// Tipos internos
// ─────────────────────────────────────────────────────────────────

type RawMatchData = {
  match_id: string;
  presence: {
    user_id: string;
    session_id: string;
    username: string;
  };
  op_code: number;
  data: Uint8Array | string;
};

// ─────────────────────────────────────────────────────────────────
// SocketManager
// ─────────────────────────────────────────────────────────────────

export class SocketManager {
  private socket: Socket | null = null;
  private matchId: string | null = null;
  private readonly sync: MatchStateSync;

  /** Listener opcional para erros não-críticos (UI pode exibir toast). */
  private onError: ((code: number, message: string) => void) | null = null;

  constructor(sync: MatchStateSync) {
    this.sync = sync;
  }

  // ─── Conexão ────────────────────────────────────────────────

  /**
   * Conecta ao servidor Nakama e configura handlers de socket.
   * Deve ser chamado uma vez antes de joinMatch.
   */
  async connect(client: Client, session: Session): Promise<void> {
    const secure = location.protocol === 'https:';
    this.socket = client.createSocket(secure, false);

    this.socket.onmatchdata = (data: RawMatchData) => {
      this.handleRawMessage(data);
    };

    this.socket.ondisconnect = () => {
      console.warn('[SocketManager] Socket desconectado');
      this.sync.reset();
    };

    await this.socket.connect(session, true);
    console.info('[SocketManager] Conectado');
  }

  /**
   * Entra em uma partida existente pelo matchId.
   * O servidor responderá com MATCH_READY.
   */
  async joinMatch(matchId: string): Promise<void> {
    if (!this.socket) throw new Error('[SocketManager] Socket não conectado');
    this.matchId = matchId;
    await this.socket.joinMatch(matchId);
    console.info(`[SocketManager] Entrou na partida: ${matchId}`);
  }

  /**
   * Cria ou entra em partida via matchmaker. Retorna matchId.
   */
  async joinMatchmaker(): Promise<string> {
    if (!this.socket) throw new Error('[SocketManager] Socket não conectado');
    const ticket = await this.socket.addMatchmaker('*', 2, 2);
    // O matchId chegará via onmatchmakermatched — aguardar evento externo
    // Retorna ticket como identificador temporário
    return ticket.ticket ?? '';
  }

  async leaveMatch(): Promise<void> {
    if (!this.socket || !this.matchId) return;
    const payload: LeaveMatchPayload = {
      matchId: this.matchId,
      playerId: '', // preenchido pelo servidor via session
    };
    await this.sendRaw(OpCode.LEAVE_MATCH, payload);
    await this.socket.leaveMatch(this.matchId);
    this.matchId = null;
    this.sync.reset();
  }

  disconnect(): void {
    this.socket?.disconnect(true);
    this.socket = null;
    this.matchId = null;
    this.sync.reset();
  }

  // ─── Envio de ações ─────────────────────────────────────────

  /**
   * Envia intenção de virar carta.
   * O servidor validará e responderá com FLIP_CARD_RESULT.
   */
  sendFlipCard(cardId: string): void {
    const payload: FlipCardPayload = { cardId };
    this.sendRaw(OpCode.FLIP_CARD, payload);
  }

  // ─── Registro de callbacks ───────────────────────────────────

  setOnError(cb: (code: number, message: string) => void): void {
    this.onError = cb;
  }

  // ─── Estado ─────────────────────────────────────────────────

  isConnected(): boolean {
    return this.socket !== null;
  }

  getCurrentMatchId(): string | null {
    return this.matchId;
  }

  // ─── Decodificação de mensagens ──────────────────────────────

  private handleRawMessage(raw: RawMatchData): void {
    let jsonString: string;

    // data pode ser Uint8Array (binary frame) ou string
    if (raw.data instanceof Uint8Array) {
      jsonString = new TextDecoder().decode(raw.data);
    } else {
      jsonString = raw.data;
    }

    let payload: unknown;
    try {
      payload = JSON.parse(jsonString);
    } catch {
      console.error('[SocketManager] JSON inválido recebido:', jsonString);
      return;
    }

    const message = this.buildServerMessage(raw.op_code, payload);
    if (message === null) {
      console.warn('[SocketManager] OpCode desconhecido:', raw.op_code);
      return;
    }

    // Erros vão para o callback de UI, não para o sync
    if (message.opCode === OpCode.ERROR) {
      const err = message as ErrorMessage;
      console.error(`[SocketManager] Erro ${err.code}: ${err.message}`);
      this.onError?.(err.code, err.message);
      this.sync.handle(message);
      return;
    }

    this.sync.handle(message);
  }

  /**
   * Converte opCode + payload bruto em ServerMessage tipado.
   * Retorna null se o opCode for desconhecido.
   */
  private buildServerMessage(opCode: number, payload: unknown): ServerMessage | null {
    const p = payload as Record<string, unknown>;

    switch (opCode) {
      case OpCode.MATCH_READY:
        return { opCode: OpCode.MATCH_READY, state: p['state'] } as MatchReadyMessage;

      case OpCode.MATCH_STATE:
        return { opCode: OpCode.MATCH_STATE, state: p['state'] } as MatchStateMessage;

      case OpCode.FLIP_CARD_RESULT:
        return {
          opCode: OpCode.FLIP_CARD_RESULT,
          cardId: p['cardId'] as string,
          accepted: p['accepted'] as boolean,
          state: (p['state'] ?? null) as FlipCardResultMessage['state'],
          reason: p['reason'] as FlipCardResultMessage['reason'],
        } as FlipCardResultMessage;

      case OpCode.TURN_CHANGE:
        return {
          opCode: OpCode.TURN_CHANGE,
          currentPlayerIndex: p['currentPlayerIndex'] as number,
          currentPlayerId: p['currentPlayerId'] as string,
        } as TurnChangeMessage;

      case OpCode.MATCH_OVER:
        return {
          opCode: OpCode.MATCH_OVER,
          winnerId: (p['winnerId'] ?? null) as string | null,
          finalScores: p['finalScores'] as Record<string, number>,
          state: p['state'],
        } as MatchOverMessage;

      case OpCode.ERROR:
        return {
          opCode: OpCode.ERROR,
          code: p['code'] as number,
          message: p['message'] as string,
        } as ErrorMessage;

      default:
        return null;
    }
  }

  // ─── Envio raw ───────────────────────────────────────────────

  private sendRaw(opCode: OpCode, payload: unknown): void {
    if (!this.socket || !this.matchId) {
      console.warn('[SocketManager] Tentativa de envio sem socket/match ativo');
      return;
    }

    const encoded = JSON.stringify(payload);
    this.socket.sendMatchState(this.matchId, opCode, encoded);
  }
}