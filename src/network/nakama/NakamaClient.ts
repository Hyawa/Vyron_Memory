import { Client, Session, Socket } from "@heroiclabs/nakama-js";

// ─────────────────────────────────────────────
//  Configuração de conexão
// ─────────────────────────────────────────────
const CONFIG = {
  serverKey: "defaultkey",
  host: window.location.hostname || "127.0.0.1",
  port: 7350,
  useSSL: false,
  socketPort: 7350,
} as const;

// ─────────────────────────────────────────────
//  NakamaClient — singleton
//
//  Responsabilidades:
//    - Criar e expor o Client HTTP do Nakama
//    - Criar, conectar e expor o Socket WebSocket
//    - Salvar / restaurar / limpar a sessão (JWT)
//    - NÃO contém lógica de negócio (auth, game, etc.)
// ─────────────────────────────────────────────
class NakamaClient {
  private readonly client: Client;
  private socket: Socket | null = null;
  private session: Session | null = null;

  private readonly SESSION_KEY = "vyron_session_token";
  private readonly REFRESH_KEY = "vyron_refresh_token";

  constructor() {
    this.client = new Client(
      CONFIG.serverKey,
      CONFIG.host,
      String(CONFIG.port),
      CONFIG.useSSL
    );

    console.log("[NakamaClient] Inicializado", {
      host: CONFIG.host,
      port: CONFIG.port,
      ssl: CONFIG.useSSL,
    });
  }

  // ─────────────────────────────────────────
  //  Getters — acesso pelos services
  // ─────────────────────────────────────────

  getClient(): Client {
    return this.client;
  }

  getSession(): Session | null {
    return this.session;
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  isAuthenticated(): boolean {
    return this.session !== null && !this.session.isexpired(Date.now() / 1000);
  }

  // ─────────────────────────────────────────
  //  Sessão — persistência no localStorage
  // ─────────────────────────────────────────

  saveSession(session: Session): void {
    this.session = session;
    localStorage.setItem(this.SESSION_KEY, session.token);
    if (session.refresh_token) {
      localStorage.setItem(this.REFRESH_KEY, session.refresh_token);
    }
    console.log("[NakamaClient] Sessão salva.");
  }

  clearSession(): void {
    this.session = null;
    localStorage.removeItem(this.SESSION_KEY);
    localStorage.removeItem(this.REFRESH_KEY);
    console.log("[NakamaClient] Sessão limpa.");
  }

  /**
   * Tenta restaurar a sessão a partir do localStorage.
   * Retorna true se a sessão for válida, false caso contrário.
   *
   * Se o access token estiver expirado mas houver refresh token,
   * tenta renovar automaticamente via Nakama.
   */
  async restoreSession(): Promise<boolean> {
    const token = localStorage.getItem(this.SESSION_KEY);
    const refreshToken = localStorage.getItem(this.REFRESH_KEY) ?? "";

    if (!token) return false;

    try {
      const restored = Session.restore(token, refreshToken);

      // Token ainda válido — usa direto
      if (!restored.isexpired(Date.now() / 1000)) {
        this.session = restored;
        console.log("[NakamaClient] Sessão restaurada do localStorage.");
        return true;
      }

      // Access token expirado — tenta refresh
      if (refreshToken) {
        console.warn("[NakamaClient] Access token expirado. Tentando refresh...");
        const newSession = await this.client.sessionRefresh(restored);
        this.saveSession(newSession);
        console.log("[NakamaClient] Sessão renovada com refresh token.");
        return true;
      }

      // Sem refresh token — sessão inválida
      console.warn("[NakamaClient] Sessão expirada e sem refresh token.");
      this.clearSession();
      return false;
    } catch (err) {
      console.warn("[NakamaClient] Falha ao restaurar sessão:", err);
      this.clearSession();
      return false;
    }
  }

  // ─────────────────────────────────────────
  //  Socket WebSocket
  // ─────────────────────────────────────────

  /**
   * Conecta o socket WebSocket ao Nakama.
   * Reutiliza a conexão se já estiver ativa.
   * Lança erro se não houver sessão ativa.
   */
  async connectSocket(): Promise<Socket> {
    if (this.socket) {
      console.log("[NakamaClient] Socket já conectado. Reutilizando.");
      return this.socket;
    }

    if (!this.session) {
      throw new Error("[NakamaClient] Sem sessão ativa para conectar o socket.");
    }

    this.socket = this.client.createSocket(CONFIG.useSSL, false);
    await this.socket.connect(this.session, true);

    console.log("[NakamaClient] Socket conectado.");
    return this.socket;
  }

  /**
   * Desconecta o socket se estiver ativo.
   */
  disconnectSocket(): void {
    if (this.socket) {
      this.socket.disconnect(true);
      this.socket = null;
      console.log("[NakamaClient] Socket desconectado.");
    }
  }
}

// Exporta como singleton — uma única instância para toda a aplicação
export default new NakamaClient();