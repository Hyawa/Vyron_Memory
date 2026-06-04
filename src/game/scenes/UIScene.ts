import * as Phaser from 'phaser';

export class UIScene extends Phaser.Scene {
    constructor() {
        super({ key: 'UIScene' });
    }
    
    initialize() {
        this.sceneKey = 'UIScene';
    }

    create() {
        const gameScene = this.scene.get('GameScene');

        // Texto de Tentativas
        this.attemptsText = this.add.text(20, 20, 'Tentativas: 0', {
            fontSize: '32px',
            fill: '#ffffff',
            fontFamily: 'Arial',
            fontStyle: 'bold'
        });

        // Texto de Vitória (escondido inicialmente)
        this.winText = this.add.text(this.scale.width / 2, this.scale.height / 2 - 100, 'VOCÊ VENCEU!', {
            fontSize: '84px',
            fill: '#4caf50',
            fontStyle: 'bold',
            fontFamily: 'Arial',
            stroke: '#000000',
            strokeThickness: 8
        }).setOrigin(0.5);
        this.winText.setVisible(false);

        // Botão de Reiniciar
        this.restartBtn = this.add.text(this.scale.width / 2, this.scale.height / 2 + 50, 'JOGAR NOVAMENTE', {
            fontSize: '36px',
            fill: '#ffffff',
            backgroundColor: '#e36387',
            padding: { x: 30, y: 15 },
            fontFamily: 'Arial',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        this.restartBtn.setInteractive({ useHandCursor: true });
        this.restartBtn.on('pointerdown', () => this.restartGame());
        
        // Hover no botão
        this.restartBtn.on('pointerover', () => this.restartBtn.setBackgroundColor('#ff789f'));
        this.restartBtn.on('pointerout', () => this.restartBtn.setBackgroundColor('#e36387'));

        this.restartBtn.setVisible(false);

        // Listeners enviados da GameScene
        gameScene.events.on('updateAttempts', (attempts) => {
            this.attemptsText.setText(`Tentativas: ${attempts}`);
        });

        gameScene.events.on('gameWon', (attempts) => {
            this.winText.setVisible(true);
            this.restartBtn.setVisible(true);
        });
    }

    restartGame() {
        // Destruir a GameScene antiga para evitar conflitos
        this.scene.stop('GameScene');
        
        // Reiniciar a GameScene e a UIScene
        this.scene.start('GameScene');
        this.scene.restart();
    }
}
