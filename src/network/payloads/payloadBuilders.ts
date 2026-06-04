/**
 * payloadBuilders.ts
 *
 * Funções puras para construir payloads enviados ao servidor Nakama.
 *
 * Responsabilidades:
 * - Produzir objetos JSON-serializáveis prontos para envio
 * - Seguir os tipos definidos em protocol.types.ts
 * - Validar campos obrigatórios em tempo de compilação (TypeScript)
 *
 * Regras:
 * - NÃO importar Phaser
 * - NÃO conter lógica de rede (sem fetch, sem socket)
 * - NÃO conter lógica de jogo
 * - Apenas construção de dados — funções puras
 */

import {
  OpCode,
  FlipCardPayload,
  LeaveMatchPayload,
} from '../types/protocol.types.js';

// ─────────────────────────────────────────────────────────────────
// Tipo base de envelope de envio
// ─────────────────────────────────────────────────────────────────

/**
 * Envelope padronizado para qualquer mensagem enviada ao servidor.
 * O SocketManager serializa `data` em JSON antes de enviar.
 */
export type OutboundMessage<T extends object = object> = {
  opCode: OpCode;
  data: T;
};

// ─────────────────────────────────────────────────────────────────
// Builders — Client → Servidor
// ─────────────────────────────────────────────────────────────────

/**
 * Jogador quer entrar em uma partida existente.
 *
 * Usado em reconexão ou join direto via convite/party.
 * Em matchmaking normal, o join é feito pelo próprio Nakama SDK
 * antes do MATCH_READY chegar — este payload é para o servidor
 * registrar a presença com contexto extra.
 */
export function buildJoinMatchPayload(
  matchId: string,
  playerId: string,
): OutboundMessage<{ matchId: string; playerId: string }> {
  if (!matchId) throw new Error('[payloadBuilders] matchId é obrigatório');
  if (!playerId) throw new Error('[payloadBuilders] playerId é obrigatório');

  return {
    opCode: OpCode.MATCH_READY, // servidor interpreta como "estou pronto"
    data: { matchId, playerId },
  };
}

/**
 * Jogador quer virar uma carta.
 *
 * O servidor valida turno, fase e estado da carta antes de aceitar.
 * Nunca enviar decisão — apenas intenção.
 */
export function buildFlipCardPayload(
  cardId: string,
): OutboundMessage<FlipCardPayload> {
  if (!cardId) throw new Error('[payloadBuilders] cardId é obrigatório');

  return {
    opCode: OpCode.FLIP_CARD,
    data: { cardId },
  };
}

/**
 * Jogador está saindo da partida voluntariamente.
 */
export function buildLeaveMatchPayload(
  matchId: string,
  playerId: string,
): OutboundMessage<LeaveMatchPayload> {
  if (!matchId) throw new Error('[payloadBuilders] matchId é obrigatório');
  if (!playerId) throw new Error('[payloadBuilders] playerId é obrigatório');

  return {
    opCode: OpCode.LEAVE_MATCH,
    data: { matchId, playerId },
  };
}

// ─────────────────────────────────────────────────────────────────
// Serialização
// ─────────────────────────────────────────────────────────────────

/**
 * Serializa o campo `data` de um OutboundMessage para string JSON.
 * Chamado pelo SocketManager antes de socket.sendMatchState().
 *
 * Separado dos builders para que os builders permaneçam puros
 * (retornam objeto, não string).
 */
export function serializePayload(message: OutboundMessage): string {
  try {
    return JSON.stringify(message.data);
  } catch (err) {
    throw new Error(`[payloadBuilders] Falha ao serializar payload: ${err}`);
  }
}

// ─────────────────────────────────────────────────────────────────
// Alias semântico para o prompt de integração
// ─────────────────────────────────────────────────────────────────

/**
 * Alias de buildFlipCardPayload com nome do prompt original.
 * Mantido para compatibilidade com chamadas já escritas.
 */
export const buildPlayMovePayload = buildFlipCardPayload;