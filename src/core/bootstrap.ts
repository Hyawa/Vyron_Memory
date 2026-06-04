import Phaser from 'phaser';
import { gameConfig } from './config/gameConfig';

window.addEventListener('load', () => {
    new Phaser.Game(gameConfig);
});