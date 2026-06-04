import AuthService from '../../network/auth/AuthService';

/**
 * Lightweight API wrapper that uses Nakama client RPC functions.
 *
 * The server is expected to expose RPCs that return JSON payloads:
 *  - reconnect_match -> { has_active_match, match_id, state }
 *  - get_match_state  -> full match state object
 *  - flip_card        -> { state }
 *  - forfeit_match    -> { state }
 *
 * Each function returns an object { data: <parsed json> } to keep compatibility
 * with the rest of the codebase which expects response.data.
 */

async function _rpc(id, payload = {}) {
    const { client, session } = AuthService;
    if (!client || !session) throw new Error('Sem sessao / client para chamar RPC');
    const payloadStr = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
    const rpcResponse = await client.rpc(session, id, payloadStr);
    // rpcResponse.payload is the serialized JSON string (per Nakama RPC contract)
    let parsed = {};
    try {
        if (rpcResponse && typeof rpcResponse.payload === 'string' && rpcResponse.payload.length) {
            parsed = JSON.parse(rpcResponse.payload);
        } else {
            parsed = rpcResponse || {};
        }
    } catch (e) {
        // If parsing fails, return raw payload wrapped
        parsed = rpcResponse;
    }
    return { data: parsed };
}

export default {
    reconnectMatch: async () => {
        return await _rpc('reconnect_match', {});
    },

    getMatchState: async (matchId) => {
        if (!matchId) throw new Error('matchId required');
        return await _rpc('get_match_state', { match_id: matchId });
    },

    flipCard: async (matchId, index) => {
        if (!matchId) throw new Error('matchId required');
        return await _rpc('flip_card', { match_id: matchId, index });
    },

    forfeitMatch: async (matchId) => {
        if (!matchId) throw new Error('matchId required');
        return await _rpc('forfeit_match', { match_id: matchId });
    }
};
