import * as Phaser from 'phaser';
import { CONFIG } from '../config/constants.js';
import AudioManager from '../../services/audio/AudioManager.js';

export class PreloadScene extends Phaser.Scene {
    constructor() {
        super({ key: 'PreloadScene' });
    }

    preload() {
        // Registrar áudios para pré-load e imagem de background
        AudioManager.init(this);
        AudioManager.registerToLoader(this.load);
        this.load.image('loading_bg', 'assets/images/ui/background_image_loading_screen.png');
        // avatar default
        this.load.image('default_avatar', 'assets/images/ui/default_avatar.png');

        // Display elements created here (preload can create display objects)
        // Fundo sólido enquanto o background image não é carregada
        this.cameras.main.setBackgroundColor(0x040218);

        const barWidth = Math.min(600, Math.floor(this.scale.width * 0.8));
        const barHeight = 12;
        const barX = (this.scale.width - barWidth) / 2;
        const barY = this.scale.height - 80;

        this._container = this.add.graphics();
        this._progress = this.add.graphics();
        this._container.fillStyle(0x000000, 0.5);
        this._container.fillRoundedRect(barX - 2, barY - 2, barWidth + 4, barHeight + 4, 6);

        this._loadingText = this.add.text(this.scale.width / 2, barY - 28, 'Carregando...', {
            fontSize: '20px',
            fill: '#ffffff',
            fontFamily: 'Arial'
        }).setOrigin(0.5);

        // Registrar callbacks de progresso
        this.load.on('progress', (value) => {
            this._progress.clear();
            this._progress.fillStyle(0x86bbd8, 1);
            this._progress.fillRoundedRect(barX, barY, Math.floor(barWidth * value), barHeight, 6);
        });

        // Se o loading_bg for carregado, exibimos a imagem por cima
        this.load.on('filecomplete-loading_bg', () => {
            try {
                const bg = this.add.image(this.scale.width / 2, this.scale.height / 2, 'loading_bg');
                bg.setDisplaySize(this.scale.width, this.scale.height);
                bg.setDepth(-1);
            } catch (e) {}
        });

        this.load.on('complete', async () => {
            // Transição suave
            this.cameras.main.fadeOut(400, 4, 6, 24);
            this.time.delayedCall(450, async () => {
                // Validate session before showing main menu
                try {
                    const AuthManager = await import('../managers/AuthManager.js');
                    const res = await AuthManager.default.validateSession();
                    if (res && res.valid) this.scene.start('MainMenu');
                    else this.scene.start('LoginScene');
                } catch (e) {
                    console.error('[PreloadScene] session validation failed', e);
                    this.scene.start('LoginScene');
                }
            });
        });

        // Safety fallback: se por algum motivo o loader travar, prosseguir após 8s
        this.time.delayedCall(8000, () => {
            if (this.scene.isActive('PreloadScene')) {
                console.warn('PreloadScene fallback triggered — proceeding to MainMenu');
                try { this.scene.start('MainMenu'); } catch (e) { console.error(e); }
            }
        });
    }

    create() {
        // Fullscreen image
        const bg = this.add.image(this.scale.width / 2, this.scale.height / 2, 'loading_bg');
        bg.setDisplaySize(this.scale.width, this.scale.height);

        // Progress bar container
        const barWidth = Math.min(600, Math.floor(this.scale.width * 0.8));
        const barHeight = 12;
        const barX = (this.scale.width - barWidth) / 2;
        const barY = this.scale.height - 80;

        const container = this.add.graphics();
        const progress = this.add.graphics();

        // Background bar
        container.fillStyle(0x000000, 0.5);
        container.fillRoundedRect(barX - 2, barY - 2, barWidth + 4, barHeight + 4, 6);

        // Texto
        const loadingText = this.add.text(this.scale.width / 2, barY - 28, 'Carregando...', {
            fontSize: '20px',
            fill: '#ffffff',
            fontFamily: 'Arial'
        }).setOrigin(0.5);

        // Atualiza barra conforme eventos emitidos no preload
        this.sys.events.on('loaderProgress', (value) => {
            progress.clear();
            progress.fillStyle(0x86bbd8, 1);
            progress.fillRoundedRect(barX, barY, Math.floor(barWidth * value), barHeight, 6);
        });

        this.sys.events.once('loaderComplete', () => {
            // Transição suave
            this.cameras.main.fadeOut(400, 4, 6, 24);
            this.time.delayedCall(450, () => {
                this.scene.start('MainMenu');
            });
        });
    }
}
