import Phaser from 'phaser';

import { Boot } from '../../game/scenes/BootScene';
import {Preloader} from '../../game/scenes/PreloaderScene';
import {MainMenu} from '../../game/scenes/MainMenuScene';
import {SinglePlayerScene} from '../../game/scenes/SinglePlayerScene';
import {MultiplayerLobby} from '../../game/scenes/MultiplayerLobbyScene';
import {MultiplayerGame} from '../../game/scenes/MultiplayerGameScene';
import {GameOver} from '../../game/scenes/GameOverScene';
import {OptionsScene} from '../../game/scenes/OptionsScene';
import {ProfileScene} from '../../game/scenes/ProfileScene';
import {UIScene} from '../../game/scenes/UIScene';

export const gameConfig: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,

    parent: 'game-container',

    backgroundColor: '#000',

    scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: window.innerWidth,
        height: window.innerHeight,
    },

    scene: [
        Boot,
        Preloader,
        MainMenu,
        SinglePlayerScene,
        MultiplayerLobby,
        MultiplayerGame,
        UIScene,
        ProfileScene,
        OptionsScene,
        GameOver
    ]
};