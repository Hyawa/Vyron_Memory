import * as Phaser from 'phaser';
import AudioManager from '../../services/audio/AudioManager.js';
import { exit } from '@tauri-apps/plugin-process';

export class MainMenu extends Phaser.Scene {
    constructor() {
        super({ key: 'MainMenu' });
    }

    preload() {
        this.load.image(
            'menu_background',
            '/assets/images/ui/menu_background.png'
        );
    }

    async create() {
        const W  = this.scale.width;
        const H  = this.scale.height;
        const cx = W / 2;

        AudioManager.init(this);

        // Inicia áudio respeitando política do navegador
        if (this.sound.context.state === 'suspended') {
            this.input.once('pointerdown', () => {
                this.sound.context.resume().then(() => {
                    AudioManager.playBgm('menu_theme');
                });
            });
        } else {
            AudioManager.playBgm('menu_theme');
        }

        // Background centralizado cobrindo toda a tela
        this.background = this.add.image(cx, H / 2, 'menu_background')
            .setOrigin(0.5)
            .setDisplaySize(W, H);

        // Logo
        const logo = this.add.text(cx, H * 0.18, 'VYRON MEMORY', {
            fontSize:   `${Math.round(H * 0.072)}px`,
            fill:       '#ffffff',
            fontFamily: 'Arial',
            fontStyle:  'bold'
        }).setOrigin(0.5);

        // Animação flutuante do logo
        this.tweens.add({
            targets:  logo,
            y:        H * 0.18 + 12,
            duration: 1500,
            ease:     'Sine.inOut',
            yoyo:     true,
            loop:     -1
        });

        // Botões
        const buttonDefs = [
            { text: 'SINGLE PLAYER', scene:  'SinglePlayerScene' },
            { text: 'MULTIPLAYER',   scene:  'MultiplayerLobby'  },
            { text: 'PERFIL',        scene:  'ProfileScene'       },
            { text: 'OPÇÕES',        scene:  'OptionsScene'       },
            { text: 'SAIR',          action: () => this.exitGame() }
        ];

        const startY   = H * 0.42;
        const spacingY = H * 0.11;
        const fontSize = Math.round(H * 0.038);
        const padX     = Math.round(W * 0.025);
        const padY     = Math.round(H * 0.018);

        buttonDefs.forEach((def, i) => {
            const btnY = startY + i * spacingY;

            const btn = this.add.text(cx, btnY, def.text, {
                fontSize:        `${fontSize}px`,
                fill:            '#ffffff',
                backgroundColor: '#e36387',
                padding:         { x: padX, y: padY },
                fontFamily:      'Arial',
                fontStyle:       'bold'
            }).setOrigin(0.5);

            btn.setInteractive({ useHandCursor: true });

            if (def.scene) {
                btn.on('pointerdown', () => {
                    AudioManager.playSfx('button_click');
                    this.scene.start(def.scene);
                });
            } else if (def.action) {
                btn.on('pointerdown', () => {
                    AudioManager.playSfx('button_click');
                    def.action();
                });
            }

            btn.on('pointerover', () => {
                btn.setBackgroundColor('#ff789f');
                AudioManager.playSfx('hover');
            });
            btn.on('pointerout', () => btn.setBackgroundColor('#e36387'));
        });
    }

    async exitGame() {
        try {
            await exit(0);
        } catch (err) {
            // Fallback: se o plugin falhar (ex: rodando no browser durante dev)
            console.warn('[MainMenu] exit() falhou, tentando window.close():', err);
            window.close();
        }
    }
}