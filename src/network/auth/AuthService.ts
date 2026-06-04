import { Session } from "@heroiclabs/nakama-js";
import NakamaClient from "../nakama/NakamaClient";

// ─────────────────────────────────────────────
//  Tipos
// ─────────────────────────────────────────────

export interface AuthResult {
  session: Session;
  username: string;
  userId: string;
}

// ─────────────────────────────────────────────
//  AuthService
//
//  Responsabilidades:
//    - Registro e login de usuários via email/password
//    - Restauração de sessão existente
//    - Logout
//
//  NÃO faz:
//    - Exibir toasts ou qualquer UI
//    - Gerenciar socket (isso é do NakamaClient)
//    - Lógica de jogo
// ─────────────────────────────────────────────
class AuthService {
  // ─────────────────────────────────────────
  //  Registro
  // ─────────────────────────────────────────

  /**
   * Cria uma nova conta com email, password e username.
   * O Nakama cria o usuário e retorna uma sessão imediatamente.
   */
  async register(
    username: string,
    email: string,
    password: string
  ): Promise<AuthResult> {
    console.log("[AuthService] register()", { username, email });

    const client = NakamaClient.getClient();

    // create=true → cria a conta se não existir
    const session = await client.authenticateEmail(
      email,
      password,
      true,
      username
    );

    NakamaClient.saveSession(session);

    return this._buildResult(session);
  }

  // ─────────────────────────────────────────
  //  Login
  // ─────────────────────────────────────────

  /**
   * Autentica um usuário existente com email e password.
   */
  async login(email: string, password: string): Promise<AuthResult> {
    console.log("[AuthService] login()", { email });

    const client = NakamaClient.getClient();

    // create=false → não cria conta, só autentica
    const session = await client.authenticateEmail(email, password, false);

    NakamaClient.saveSession(session);

    return this._buildResult(session);
  }

  // ─────────────────────────────────────────
  //  Restauração de sessão
  // ─────────────────────────────────────────

  /**
   * Tenta restaurar uma sessão salva do localStorage.
   * Retorna AuthResult se válida, null se não houver sessão ou estiver expirada.
   *
   * Deve ser chamado no Boot/Preloader antes de decidir qual scene exibir.
   */
  async restoreSession(): Promise<AuthResult | null> {
    const valid = await NakamaClient.restoreSession();

    if (!valid) return null;

    const session = NakamaClient.getSession()!;
    return this._buildResult(session);
  }

  // ─────────────────────────────────────────
  //  Logout
  // ─────────────────────────────────────────

  async logout(): Promise<void> {
    console.log("[AuthService] logout()");
    NakamaClient.disconnectSocket();
    NakamaClient.clearSession();
  }

  // ─────────────────────────────────────────
  //  Getters
  // ─────────────────────────────────────────

  isAuthenticated(): boolean {
    return NakamaClient.isAuthenticated();
  }

  getCurrentSession(): Session | null {
    return NakamaClient.getSession();
  }

  // ─────────────────────────────────────────
  //  Helpers privados
  // ─────────────────────────────────────────

  private _buildResult(session: Session): AuthResult {
    return {
      session,
      username: session.username ?? "Jogador",
      userId: session.user_id ?? "",
    };
  }
}

export default new AuthService();