/**
 * protocol.types.ts
 *
 * Contrato de comunicação entre client Phaser e servidor Nakama.
 *
 * Regras deste módulo:
 * - NÃO importar Phaser
 * - NÃO importar vyron-memory-engine
 * - NÃO conter lógica de jogo
 * - Apenas tipos e constantes de protocolo
 */

// ─────────────────────────────────────────────────────────────────
// OpCodes
// ─────────────────────────────────────────────────────────────────

/**
 * Códigos de operação trocados via socket Nakama.
 *
 * Client → Servidor: FLIP_CARD, LEAVE_MATCH
 * Servidor → Client: MATCH_READY, MATCH_STATE, TURN_CHANGE,
 *                    FLIP_CARD_RESULT, MATCH_OVER, ERROR
 */
export const OpCode = {
  // ── Client → Servidor ──────────────────────────────────────────

  /** Jogador quer virar uma carta. */
  FLIP_CARD: 1,

  /** Jogador saiu/abandonou a partida. */
  LEAVE_MATCH: 2,

  // ── Servidor → Client ──────────────────────────────────────────

  /** Partida criada, envia estado inicial completo. */
  MATCH_READY: 10,

  /** Snapshot completo do estado atual (reconexão, late-join). */
  MATCH_STATE: 11,

  /** Resultado de uma tentativa de virar carta. */
  FLIP_CARD_RESULT: 12,

  /** O turno mudou para outro jogador. */
  TURN_CHANGE: 13,

  /** Partida encerrada com resultado. */
  MATCH_OVER: 14,

  /** Erro de protocolo ou ação inválida. */
  ERROR: 99,
} as const;

export type OpCode = (typeof OpCode)[keyof typeof OpCode];

// ─────────────────────────────────────────────────────────────────
// DTOs — estruturas de dados espelhadas do servidor
// ─────────────────────────────────────────────────────────────────

/**
 * Estado de uma carta conforme o servidor envia.
 * Nunca contém símbolo visual — isso é mapeado no client.
 */
export type CardDTO = {
  id: string;
  pairId: string;
  faceUp: boolean;
  matched: boolean;
  locked: boolean;
};

export type PlayerDTO = {
  id: string;
  displayName: string;
  score: number;
  combo: number;
  turnsPlayed: number;
  /** true se o jogador abandonou a partida */
  disconnected: boolean;
};

export type GamePhaseDTO =
  | 'waiting'
  | 'playing'
  | 'checking'
  | 'revealing_mismatch'
  | 'finished';

/**
 * Snapshot completo do estado de jogo recebido do servidor.
 * Esta é a única fonte de verdade no client.
 */
export type MatchStateDTO = {
  matchId: string;
  phase: GamePhaseDTO;
  cards: CardDTO[];
  players: PlayerDTO[];
  currentPlayerIndex: number;
  flippedCardIds: string[];
  totalPairs: number;
  matchedPairs: number;
  elapsedTimeMs: number;
  tick: number;
  winnerId: string | null;
};

// ─────────────────────────────────────────────────────────────────
// Payloads — Client → Servidor
// ─────────────────────────────────────────────────────────────────

/** Enviado quando o jogador clica uma carta. */
export type FlipCardPayload = {
  cardId: string;
};

/** Enviado quando o jogador sai voluntariamente. */
export type LeaveMatchPayload = {
  matchId: string;
  playerId: string;
};

// ─────────────────────────────────────────────────────────────────
// Server Messages — Servidor → Client
// ─────────────────────────────────────────────────────────────────

/** Chegada quando a partida começa. Contém estado inicial completo. */
export type MatchReadyMessage = {
  opCode: typeof OpCode.MATCH_READY;
  state: MatchStateDTO;
};

/** Snapshot completo enviado sob demanda (reconexão, sync forçado). */
export type MatchStateMessage = {
  opCode: typeof OpCode.MATCH_STATE;
  state: MatchStateDTO;
};

/**
 * Resultado de uma tentativa de flip.
 * Se accepted = false, o client deve ignorar e não animar.
 */
export type FlipCardResultMessage = {
  opCode: typeof OpCode.FLIP_CARD_RESULT;
  cardId: string;
  accepted: boolean;
  /** Estado após o flip (somente quando accepted = true) */
  state: MatchStateDTO | null;
  reason?: 'not_your_turn' | 'card_locked' | 'card_matched' | 'invalid_phase';
};

/** Notifica troca de turno. */
export type TurnChangeMessage = {
  opCode: typeof OpCode.TURN_CHANGE;
  currentPlayerIndex: number;
  currentPlayerId: string;
};

/** Partida encerrada. */
export type MatchOverMessage = {
  opCode: typeof OpCode.MATCH_OVER;
  winnerId: string | null;
  /** Scores finais indexados por playerId */
  finalScores: Record<string, number>;
  state: MatchStateDTO;
};

/** Erro de protocolo retornado pelo servidor. */
export type ErrorMessage = {
  opCode: typeof OpCode.ERROR;
  code: number;
  message: string;
};

/**
 * União discriminada de todas as mensagens recebidas do servidor.
 * Use opCode como discriminante.
 */
export type ServerMessage =
  | MatchReadyMessage
  | MatchStateMessage
  | FlipCardResultMessage
  | TurnChangeMessage
  | MatchOverMessage
  | ErrorMessage;

// ─────────────────────────────────────────────────────────────────
// Envelope Nakama
// ─────────────────────────────────────────────────────────────────

/**
 * Formato bruto que chega pelo socket Nakama antes de desserializar.
 * O campo `data` é JSON.stringify do payload específico.
 */
export type NakamaMatchData = {
  matchId: string;
  presence: {
    userId: string;
    sessionId: string;
    username: string;
  };
  opCode: number;
  data: string; // JSON serializado
};