import * as Phaser from 'phaser';

export const CONFIG = {
    CARD_WIDTH: 120,
    CARD_HEIGHT: 120,
    CARD_SPACING: 20,
    COLORS: {
        CARD_BACK: 0x1f1d36,
        CARD_FRONT: 0x86bbd8,
        BACKGROUND: 0x040218,
        TEXT: '#333333',
        STROKE: 0xe36387
    },
    SYMBOLS: [
        '🚀', '👾', '🌟', '🛸', '🛰️', '🌌', '👽', '🌎', 
        '🔭', '📡', '💫', '🔴', '🟢', '🔵', '🟡', '🟣',
        '🎮', '🎯', '🏆', '💥', '🌀', '⚡', '🔥', '❄️'
    ], // 24 símbolos para grids maiores
    ANIMATION_SPEED: 200, // milissegundos
    SCALE: {
        MODE: Phaser.Scale.ScaleModes.FIT,
        AUTO_CENTER: Phaser.Scale.Center.CENTER_BOTH
    }
};
