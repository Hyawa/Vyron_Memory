/**
 * MatchStateSync.ts
 *
 * Responsabilidade única: guardar e expor o estado recebido do servidor.
 *
 * Regras deste módulo:
 * - NÃO tomar decisões de jogo
 * - NÃO modificar estado parcialmente (sempre substituição total)
 * - NÃO importar Phaser
 * - Apenas armazenar e expor leitura
 */

import {
  MatchStateDTO,
  CardDTO,
  PlayerDTO,
  GamePhaseDTO,
  MatchReadyMessage,
  MatchStateMessage,
  FlipCardResultMessage,
  TurnChangeMessage,
  MatchOverMessage,
  ServerMessage,
  OpCode,
} from '../../network/types/protocol.types';

// ─────────────────────────────────────────────────────────────────
// Tipos auxiliares de leitura
// ─────────────────────────────────────────────────────────────────

export type SyncListener = (state: MatchStateDTO) => void;

export type SyncStatus = 'idle' | 'synced' | 'stale';

// ─────────────────────────────────────────────────────────────────
// MatchStateSync
// ─────────────────────────────────────────────────────────────────

export class MatchStateSync {
  private state: MatchStateDTO | null = null;
  private lastTick: number = -1;
  private status: SyncStatus = 'idle';

  /** Listeners registrados para serem notificados em cada update. */
  private listeners: SyncListener[] = [];

  // ─── Recepção de mensagens do servidor ───────────────────────

  /**
   * Ponto de entrada central. Recebe qualquer ServerMessage e
   * roteia para o handler correto.
   */
  handle(message: ServerMessage): void {
    switch (message.opCode) {
      case OpCode.MATCH_READY:
        this.applyState((message as MatchReadyMessage).state);
        break;

      case OpCode.MATCH_STATE:
        this.applyState((message as MatchStateMessage).state);
        break;

      case OpCode.FLIP_CARD_RESULT: {
        const msg = message as FlipCardResultMessage;
        if (msg.accepted && msg.state !== null) {
          this.applyState(msg.state);
        }
        // Se não accepted, ignora — servidor rejeitou a ação
        break;
      }

      case OpCode.TURN_CHANGE:
        // TurnChange é informacional; o estado completo chega
        // via MATCH_STATE ou FLIP_CARD_RESULT. Apenas notifica listeners
        // com o estado atual para que a UI atualize o indicador de turno.
        if (this.state !== null) {
          const msg = message as TurnChangeMessage;
          // Aplica atualização mínima de currentPlayerIndex sem substituir
          // o estado inteiro com dados potencialmente desatualizados.
          this.applyState({
            ...this.state,
            currentPlayerIndex: msg.currentPlayerIndex,
          });
        }
        break;

      case OpCode.MATCH_OVER: {
        const msg = message as MatchOverMessage;
        this.applyState(msg.state);
        break;
      }

      case OpCode.ERROR:
        // Erros não alteram estado — apenas logam
        console.warn('[MatchStateSync] Erro do servidor:', message);
        break;
    }
  }

  // ─── Estado atual ─────────────────────────────────────────────

  /** Estado atual ou null se ainda não recebeu nenhum update. */
  getState(): MatchStateDTO | null {
    return this.state;
  }

  /** true se já recebeu pelo menos um estado do servidor. */
  isReady(): boolean {
    return this.state !== null;
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  getLastTick(): number {
    return this.lastTick;
  }

  // ─── Helpers de leitura (sem lógica de jogo) ─────────────────

  getCards(): CardDTO[] {
    return this.state?.cards ?? [];
  }

  getPlayers(): PlayerDTO[] {
    return this.state?.players ?? [];
  }

  getPhase(): GamePhaseDTO | null {
    return this.state?.phase ?? null;
  }

  getCurrentPlayerIndex(): number {
    return this.state?.currentPlayerIndex ?? 0;
  }

  getCurrentPlayer(): PlayerDTO | null {
    if (!this.state) return null;
    return this.state.players[this.state.currentPlayerIndex] ?? null;
  }

  getPlayerById(playerId: string): PlayerDTO | null {
    return this.state?.players.find((p) => p.id === playerId) ?? null;
  }

  getCardById(cardId: string): CardDTO | null {
    return this.state?.cards.find((c) => c.id === cardId) ?? null;
  }

  getFlippedCards(): CardDTO[] {
    if (!this.state) return [];
    return this.state.cards.filter(
      (c) => c.faceUp && !c.matched,
    );
  }

  getMatchedCards(): CardDTO[] {
    if (!this.state) return [];
    return this.state.cards.filter((c) => c.matched);
  }

  getUnrevealedCards(): CardDTO[] {
    if (!this.state) return [];
    return this.state.cards.filter((c) => !c.faceUp && !c.matched);
  }

  isMatchFinished(): boolean {
    return this.state?.phase === 'finished';
  }

  getWinnerId(): string | null {
    return this.state?.winnerId ?? null;
  }

  getMatchedPairs(): number {
    return this.state?.matchedPairs ?? 0;
  }

  getTotalPairs(): number {
    return this.state?.totalPairs ?? 0;
  }

  getElapsedTimeMs(): number {
    return this.state?.elapsedTimeMs ?? 0;
  }

  /**
   * Retorna um snapshot readonly do board: apenas IDs, faceUp e matched.
   * Útil para a Scene renderizar sem precisar percorrer a lista inteira.
   */
  getBoardState(): ReadonlyArray<Pick<CardDTO, 'id' | 'faceUp' | 'matched' | 'locked'>> {
    return this.getCards().map(({ id, faceUp, matched, locked }) => ({
      id,
      faceUp,
      matched,
      locked,
    }));
  }

  // ─── Listeners ───────────────────────────────────────────────

  /**
   * Registra callback chamado toda vez que o estado é atualizado.
   * Retorna função de unsubscribe.
   */
  subscribe(listener: SyncListener): () => void {
    this.listeners.push(listener);
    // Se já tem estado, notifica imediatamente
    if (this.state !== null) {
      listener(this.state);
    }
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  // ─── Reset ───────────────────────────────────────────────────

  /** Limpa estado local. Chamado ao sair da partida. */
  reset(): void {
    this.state = null;
    this.lastTick = -1;
    this.status = 'idle';
    this.listeners = [];
  }

  // ─── Aplicação de estado ─────────────────────────────────────

  /**
   * Substitui o estado inteiro. Nunca mutação parcial.
   * Rejeita estados mais antigos que o atual (tick menor).
   */
  private applyState(incoming: MatchStateDTO): void {
    // Proteção contra estados desatualizados (out-of-order)
    if (this.state !== null && incoming.tick < this.lastTick) {
      console.warn(
        `[MatchStateSync] Estado descartado: tick ${incoming.tick} < lastTick ${this.lastTick}`,
      );
      return;
    }

    this.state = Object.freeze({ ...incoming });
    this.lastTick = incoming.tick;
    this.status = 'synced';

    this.notifyListeners();
  }

  private notifyListeners(): void {
    if (this.state === null) return;
    const snapshot = this.state;
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch (err) {
        console.error('[MatchStateSync] Erro em listener:', err);
      }
    }
  }
}