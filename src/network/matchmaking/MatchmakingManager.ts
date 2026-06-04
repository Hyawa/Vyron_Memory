type UIState = "IDLE" | "IN_QUEUE" | "MATCH_FOUND" | "IN_MATCH" | "RECONNECTING";

interface MatchmakingManagerEvents {
  onStateChange: (state: UIState) => void;
  onMatchFound: (matchId: string) => void;
}

export class MatchmakingManager {
  private currentState: UIState = "IDLE";
  private currentMatchId: string | null = null;
  
  constructor(private nakamaClient: any, private scene: Phaser.Scene) {
    this.setupListeners();
  }

  private setupListeners() {
    // Escuta eventos vindos do Nakama
    this.nakamaClient.socket.on("match_found", (data: { matchId: string }) => {
      this.handleMatchFound(data.matchId);
    });

    this.nakamaClient.socket.on("match_joined", () => {
      this.transitionTo("IN_MATCH");
    });

    this.nakamaClient.socket.on("match_state", (state: any) => {
      // Repassa apenas para a engine renderizar
      this.scene.events.emit("ENGINE_STATE_UPDATE", state);
    });

    this.nakamaClient.socket.on("disconnected", () => {
      this.handleDisconnect();
    });
  }

  public async enterQueue() {
    this.transitionTo("IN_QUEUE");
    await this.nakamaClient.rpc("find_match");
  }

  private handleMatchFound(matchId: string) {
    this.currentMatchId = matchId;
    this.transitionTo("MATCH_FOUND");
    
    // Feedback de UX: Popup ou Toast
    this.scene.events.emit("SHOW_POPUP", "Match Found! Entrando...");

    setTimeout(() => {
      this.nakamaClient.joinMatch(matchId);
    }, 1500); // Delay curto para UX
  }

  private handleDisconnect() {
    this.transitionTo("RECONNECTING");
    this.attemptReconnect();
  }

  private async attemptReconnect() {
    if (!this.currentMatchId) return;
    
    try {
      await this.nakamaClient.reconnect(this.currentMatchId);
      this.transitionTo("IN_MATCH");
    } catch (e) {
      console.error("Falha ao reconectar", e);
      // Aqui você poderia implementar um contador de tentativas ou timeout
    }
  }

  private transitionTo(newState: UIState) {
    this.currentState = newState;
    this.scene.events.emit("UI_STATE_CHANGE", newState);
    console.log(`[UX] Estado: ${newState}`);
  }
}