/**
 * GameEngineAdapter
 *
 * Bridge entre o GameState da vyron-memory-engine e utilitários
 * que a camada Phaser pode precisar para converter/formatar dados.
 *
 * NÃO contém lógica de gameplay.
 * NÃO importa nada do Phaser.
 * Apenas transforma e formata dados do estado.
 */

import { GameState, PlayerState, CardState, GamePhase } from 'vyron-memory-engine';

// ─── Formatação de tempo ──────────────────────────────────────────

/**
 * Converte elapsedTimeMs em string formatada "MM:SS".
 */
export function formatElapsed(state: GameState): string {
  const totalSeconds = Math.floor(state.elapsedTimeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// ─── Scores ───────────────────────────────────────────────────────

export function getPlayerScore(state: GameState, playerIndex: number): number {
  return state.players[playerIndex]?.score ?? 0;
}

export function getPlayerCombo(state: GameState, playerIndex: number): number {
  return state.players[playerIndex]?.combo ?? 0;
}

export function getLeaderIndex(state: GameState): number {
  if (state.players.length < 2) return 0;
  return state.players[0].score >= state.players[1].score ? 0 : 1;
}

// ─── Cartas ───────────────────────────────────────────────────────

export function getFlippedCards(state: GameState): CardState[] {
  return state.cards.filter((c) => c.faceUp && !c.matched);
}

export function getMatchedCards(state: GameState): CardState[] {
  return state.cards.filter((c) => c.matched);
}

export function getUnrevealedCards(state: GameState): CardState[] {
  return state.cards.filter((c) => !c.faceUp && !c.matched);
}

export function findCardById(state: GameState, id: string): CardState | undefined {
  return state.cards.find((c) => c.id === id);
}

/**
 * Retorna o pairId parceiro de um card — útil para o bot.
 */
export function findPairPartner(
  state: GameState,
  cardId: string,
): CardState | undefined {
  const card = findCardById(state, cardId);
  if (!card) return undefined;
  return state.cards.find((c) => c.pairId === card.pairId && c.id !== cardId);
}

// ─── Fase ────────────────────────────────────────────────────────

export function isGameFinished(state: GameState): boolean {
  return state.phase === 'finished';
}

export function isChecking(state: GameState): boolean {
  return state.phase === 'checking';
}

export function isRevealingMismatch(state: GameState): boolean {
  return state.phase === 'revealing_mismatch';
}

// ─── Resultado final ─────────────────────────────────────────────

export type GameResult = 'player_win' | 'bot_win' | 'draw';

/**
 * Interpreta o resultado final a partir dos scores.
 * Assume index 0 = jogador humano, index 1 = bot.
 */
export function resolveGameResult(state: GameState): GameResult {
  const p = state.players[0]?.score ?? 0;
  const b = state.players[1]?.score ?? 0;
  if (p > b) return 'player_win';
  if (b > p) return 'bot_win';
  return 'draw';
}

export const RESULT_MESSAGES: Record<GameResult, string> = {
  player_win: 'VOCÊ VENCEU!',
  bot_win: 'BOT VENCEU!',
  draw: 'EMPATE!',
};