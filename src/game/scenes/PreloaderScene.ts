import { Scene } from 'phaser';

export class Preloader extends Scene {
    constructor() {
        super('Preloader');
    }

    init() {
        const width = this.scale.width;
        const height = this.scale.height;

        // Barra de progresso simples
        this.add
            .rectangle(width / 2, height / 2, width * 0.4 + 8, 40)
            .setStrokeStyle(2, 0xffffff);

        const progressBar = this.add
            .rectangle(width / 2 - width * 0.2, height / 2, 4, 32, 0xffffff)
            .setOrigin(0, 0.5);

        this.load.on('progress', (progress) => {
            progressBar.width = 4 + (width * 0.4 * progress);
        });

        // Evita preload quebrar silenciosamente
        this.load.on('loaderror', (file) => {
            console.warn(
                `[Preloader] Failed loading asset: ${file.key}`,
                file
            );
        });
    }

    preload() {
    // Background music
    this.load.audio(
        'menu_theme',
        '/assets/audio/bgm/menu_theme.mp3'
    );

    this.load.audio(
        'gameplay_theme',
        '/assets/audio/bgm/gameplay_theme.mp3'
    );

    // Sound effects
    const sfxList = [
        'button_click',
        'combo_01',
        'combo_02',
        'combo_03',
        'defeat',
        'dominating_voice',
        'error_toast',
        'hover',
        'legendary_voice',
        'matchmaking_found',
        'notification',
        'pair_match_01_',
        'pair_match_02_',
        'pair_match_03_',
        'success_toast',
        'timer_warning',
        'turn_change',
        'unstoppable_voice',
        'victory'
    ];

    for (const key of sfxList) {
        this.load.audio(
            key,
            `/assets/audio/sfx/${key}.mp3`
        );
    }
}

    create() {
        // O launcher já garante autenticação.
        // O jogo apenas inicia.
        this.scene.start('MainMenu');
    }
}