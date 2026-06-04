import * as Phaser from 'phaser';

export class MultiplayerLobby extends Phaser.Scene {
    // Referências para destruição segura
    private friendRows: Phaser.GameObjects.GameObject[] = [];
    private pendingRows: Phaser.GameObjects.GameObject[] = [];
    private partyRows: Phaser.GameObjects.GameObject[] = [];
    private statusText!: Phaser.GameObjects.Text;
    private friendsText!: Phaser.GameObjects.Text;
    private pendingText!: Phaser.GameObjects.Text;

    constructor() {
        super({ key: 'MultiplayerLobby' });
    }

    create() {
        this.cameras.main.setBackgroundColor(0x040218);
        
        this.buildUI();
        this.setStatus('Conectado ao Lobby');

        // Escuta atualizações de dados que virão do Controller/Manager
        this.events.on('UPDATE_SOCIAL_LISTS', this.updateSocialLists, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    }

    private buildUI() {
        const { width: W, height: H } = this.scale;
        const cx = W / 2;
        const cy = H / 2;

        const cardW = Math.min(1200, W * 0.88);
        const cardH = Math.min(760, H * 0.78);

        // Card Principal
        this.add.rectangle(cx, cy, cardW, cardH, 0x0f1530).setStrokeStyle(2, 0x86bbd8);

        this.statusText = this.add.text(cx, cy - 200, '', {
            fontSize: '18px', fill: '#d7e8ff'
        }).setOrigin(0.5);

        this.createButtons(cx, cy);
        this.createPanels(cx, cy, cardW);
    }

    private createButtons(cx: number, cy: number) {
        const buttons = [
            { text: 'Ranked', action: () => this.events.emit('JOIN_QUEUE', 'ranked') },
            { text: 'Casual', action: () => this.events.emit('JOIN_QUEUE', 'casual') },
            { text: 'Criar Sala', action: () => this.events.emit('CREATE_ROOM') },
            { text: 'Voltar', action: () => this.scene.start('MainMenu') },
        ];

        buttons.forEach((b, i) => {
            const btn = this.add.text(cx, (cy - 100) + (i * 50), b.text, {
                fontSize: '20px', fill: '#fff', backgroundColor: '#e36387', padding: { x: 16, y: 8 }
            }).setOrigin(0.5).setInteractive({ useHandCursor: true });
            
            btn.on('pointerdown', b.action);
        });
    }

    private createPanels(cx: number, cy: number, cardW: number) {
        const panelX = cx + cardW / 2 - 160;
        this.friendsText = this.add.text(panelX - 80, cy - 175, 'Carregando amigos...', { fontSize: '15px', fill: '#d7e8ff' });
        this.pendingText = this.add.text(panelX - 80, cy + 45, 'Sem pedidos.', { fontSize: '15px', fill: '#d7e8ff' });
    }

    // Método único para atualizar listas via dados injetados
    private updateSocialLists(data: { friends: any[], pending: any[] }) {
        this.renderFriends(data.friends);
        this.renderPending(data.pending);
    }

    private renderFriends(friends: any[]) {
        this.friendRows.forEach(r => r.destroy());
        this.friendRows = [];
        this.friendsText.setText(friends.length ? '' : 'Nenhum amigo online.');
        
        friends.forEach((f, i) => {
            const y = this.friendsText.y + (i * 24);
            const text = this.add.text(this.friendsText.x, y, f.username, { fontSize: '15px', fill: '#fff' });
            const btn = this.add.text(this.friendsText.x + 130, y, '[convidar]', { fontSize: '13px', fill: '#86bbd8' })
                .setInteractive({ useHandCursor: true })
                .on('pointerdown', () => this.events.emit('INVITE_FRIEND', f.id));
            
            this.friendRows.push(text, btn);
        });
    }

    private renderPending(pending: any[]) {
        this.pendingRows.forEach(r => r.destroy());
        this.pendingRows = [];
        this.pendingText.setText(pending.length ? '' : 'Sem pedidos.');

        pending.forEach((p, i) => {
            const y = this.pendingText.y + (i * 24);
            const text = this.add.text(this.pendingText.x, y, p.username, { fontSize: '15px', fill: '#fff' });
            const btn = this.add.text(this.pendingText.x + 130, y, '[aceitar]', { fontSize: '13px', fill: '#86bbd8' })
                .setInteractive({ useHandCursor: true })
                .on('pointerdown', () => this.events.emit('ACCEPT_REQUEST', p.requestId));
            
            this.pendingRows.push(text, btn);
        });
    }

    public setStatus(msg: string) {
        if (this.statusText) this.statusText.setText(msg);
    }

    private shutdown() {
        this.events.off('UPDATE_SOCIAL_LISTS');
    }
}