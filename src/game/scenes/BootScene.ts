import { Scene } from 'phaser';

export class Boot extends Scene {
    constructor() {
        super('Boot');
    }

    preload() {
        // Assets mínimos do boot podem ser carregados aqui futuramente.
    }

    create() {
        this.scene.start('Preloader');
    }
}