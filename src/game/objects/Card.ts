import * as Phaser from 'phaser';
import { CONFIG } from '../../core/config/constants';

export class Card extends Phaser.GameObjects.Container {
    public id: string | number;
    public symbol: string;
    public isFlipped: boolean = false;
    public isMatched: boolean = false;

    private cardBack: Phaser.GameObjects.Rectangle;
    private cardFront: Phaser.GameObjects.Rectangle;
    private symbolImage: Phaser.GameObjects.Image;

    constructor(scene: Phaser.Scene, x: number, y: number, symbol: string, id: string | number) {
        super(scene, x, y);

        this.id = id;
        this.symbol = symbol;

        this.cardBack = scene.add.rectangle(0, 0, CONFIG.CARD_WIDTH, CONFIG.CARD_HEIGHT, CONFIG.COLORS.CARD_BACK).setOrigin(0.5, 0.5);
        this.cardBack.setStrokeStyle(4, CONFIG.COLORS.STROKE);

        this.cardFront = scene.add.rectangle(0, 0, CONFIG.CARD_WIDTH, CONFIG.CARD_HEIGHT, CONFIG.COLORS.CARD_FRONT).setOrigin(0.5, 0.5);
        this.cardFront.setStrokeStyle(4, 0xffffff);
        this.cardFront.setVisible(false);

        this.symbolImage = scene.add.image(0, 0, this._createEmojiTexture(symbol));
        this.symbolImage.setVisible(false);

        this.add([this.cardBack, this.cardFront, this.symbolImage]);

        // Define o tamanho real do Container para receber cliques
        this.setSize(CONFIG.CARD_WIDTH, CONFIG.CARD_HEIGHT);
        // O próprio Phaser gerencia a emissão do 'pointerdown' nativamente a partir daqui
        this.setInteractive({ useHandCursor: true });

        scene.add.existing(this);
    }

    private _createEmojiTexture(symbol: string): string {
        const key = `emoji_card_${this.id}`;
        const fontSize = Math.max(28, Math.floor(CONFIG.CARD_WIDTH * 0.5));

        if (this.scene.textures.exists(key)) {
            this.scene.textures.remove(key);
        }

        const canvas = document.createElement('canvas');
        canvas.width = CONFIG.CARD_WIDTH;
        canvas.height = CONFIG.CARD_HEIGHT;
        const ctx = canvas.getContext('2d');
        
        if (ctx) {
            ctx.font = `${fontSize}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(symbol, CONFIG.CARD_WIDTH / 2, CONFIG.CARD_HEIGHT / 2);
        }

        this.scene.textures.addCanvas(key, canvas);
        return key;
    }

    public setSymbol(symbol: string): void {
        this.symbol = symbol;
        this.symbolImage.setTexture(this._createEmojiTexture(symbol));
    }

    public setFlipped(isFlipped: boolean): void {
        this.isFlipped = !!isFlipped;
        this.cardBack.setVisible(!this.isFlipped);
        this.cardFront.setVisible(this.isFlipped);
        this.symbolImage.setVisible(this.isFlipped);
    }

    public flip(callback?: () => void): void {
        if (this.isFlipped || this.isMatched) return;

        this.scene.tweens.add({
            targets: this,
            scaleX: 0,
            duration: CONFIG.ANIMATION_SPEED / 2,
            onComplete: () => {
                this.isFlipped = true;
                this.cardBack.setVisible(false);
                this.cardFront.setVisible(true);
                this.symbolImage.setVisible(true);

                this.scene.tweens.add({
                    targets: this,
                    scaleX: 1,
                    duration: CONFIG.ANIMATION_SPEED / 2,
                    onComplete: callback
                });
            }
        });
    }

    public flipBack(callback?: () => void): void {
        if (!this.isFlipped || this.isMatched) {
            if (callback) callback();
            return;
        }

        this.scene.tweens.add({
            targets: this,
            scaleX: 0,
            duration: CONFIG.ANIMATION_SPEED / 2,
            onComplete: () => {
                this.isFlipped = false;
                this.cardFront.setVisible(false);
                this.symbolImage.setVisible(false);
                this.cardBack.setVisible(true);

                this.scene.tweens.add({
                    targets: this,
                    scaleX: 1,
                    duration: CONFIG.ANIMATION_SPEED / 2,
                    onComplete: callback
                });
            }
        });
    }

    public match(): void {
        if (this.isMatched) return;
        this.isMatched = true;
        this.disableInteractive(); 

        this.scene.tweens.add({
            targets: this,
            scale: 1.1,
            alpha: 0.6,
            duration: CONFIG.ANIMATION_SPEED,
            yoyo: true,
            ease: 'Sine.easeInOut'
        });
    }
}