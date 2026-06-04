import SettingsManager from '../settings/SettingsManager.js';

const BGM = 'bgm';
const SFX = 'sfx';

export default class AudioManager {
    static _scene        = null;
    static _bgmKey       = null;
    static _bgmInstance  = null;
    static _unlockBound  = false;
    static _lastVoiceTime = 0;

    // ── Init ─────────────────────────────────────────────────────────────────
    // Deve ser chamado no create() de CADA cena que usar áudio.
    // Sempre atualiza a referência da cena para evitar referências stale.
    static init(scene) {
        this._scene = scene;
        this._registerUnlockHandler(scene);
    }

    // Registra o desbloqueio do AudioContext uma única vez, globalmente.
    // O browser exige um gesto do usuário antes de permitir áudio.
    static _registerUnlockHandler(scene) {
        if (this._unlockBound) return;
        this._unlockBound = true;

        const ctx = scene.sound.context;
        if (!ctx) return;

        if (ctx.state === 'suspended') {
            const unlock = () => {
                ctx.resume().catch(() => {});
                document.removeEventListener('pointerdown', unlock);
                document.removeEventListener('keydown',    unlock);
            };
            document.addEventListener('pointerdown', unlock, { once: true });
            document.addEventListener('keydown',     unlock, { once: true });
        }
    }

    // ── Loader helper ────────────────────────────────────────────────────────
    // Mantido para compatibilidade com PreloadScene caso ela seja reativada.
    static registerToLoader(loader) {
        loader.audio('menu_theme',     'assets/audio/bgm/menu_theme.mp3');
        loader.audio('gameplay_theme', 'assets/audio/bgm/gameplay_theme.mp3');

        const sfxList = [
            'button_click', 'combo_01', 'combo_02', 'combo_03',
            'defeat', 'dominating_voice', 'error_toast', 'hover',
            'legendary_voice', 'matchmaking_found', 'notification',
            'pair_match_01_', 'pair_match_02_', 'pair_match_03_',
            'success_toast', 'timer_warning', 'turn_change',
            'unstoppable_voice', 'victory'
        ];
        sfxList.forEach(k => loader.audio(k, `assets/audio/sfx/${k}.mp3`));
    }

    // ── BGM ──────────────────────────────────────────────────────────────────
    static playBgm(key, opts = {}) {
        if (!this._scene) return;

        const settings = SettingsManager.load();
        if (settings.muteMusic) return;

        const vol = (settings.masterVolume ?? 1) * (settings.musicVolume ?? 0.8);

        // Já tocando a mesma BGM → não reinicia
        if (this._bgmKey === key && this._bgmInstance?.isPlaying) return;

        // Para a BGM anterior
        this.stopBgm();

        try {
            this._bgmInstance = this._scene.sound.add(key, { loop: true, volume: vol });
            this._bgmKey = key;
            this._bgmInstance.play();
        } catch (e) {
            console.warn('[AudioManager] playBgm falhou:', key, e);
        }
    }

    static stopBgm() {
        if (this._bgmInstance) {
            try { this._bgmInstance.stop(); } catch (e) {}
            this._bgmInstance = null;
            this._bgmKey = null;
        }
    }

    // Transfere a BGM para uma nova cena sem interromper a reprodução.
    // Chame no create() da nova cena: AudioManager.transferTo(this)
    static transferTo(newScene) {
        this._scene = newScene;

        if (this._bgmInstance) {
            // Remove o som do sistema antigo e readiciona ao novo
            try {
                newScene.sound.add(this._bgmKey, { loop: true })
                    .setVolume(this._bgmInstance.volume);
            } catch (e) {}
        }
    }

    // ── SFX ──────────────────────────────────────────────────────────────────
    static playSfx(key, opts = {}) {
        if (!this._scene) return;

        const settings = SettingsManager.load();
        if (settings.muteSfx) return;

        const vol = (settings.masterVolume ?? 1) * (settings.sfxVolume ?? 1);

        try {
            const sound = this._scene.sound.add(key, { volume: vol });
            sound.play();
            sound.once('complete', () => { try { sound.destroy(); } catch (e) {} });
        } catch (e) {
            console.warn('[AudioManager] playSfx falhou:', key, e);
        }
    }

    // Voice com cooldown de 2s para evitar spam
    static playVoice(key) {
        const now = Date.now();
        if (now - this._lastVoiceTime < 2000) return;
        this._lastVoiceTime = now;
        this.playSfx(key);
    }

    // ── Volume / Mute (persistidos via SettingsManager) ───────────────────────
    static setMasterVolume(v) {
        SettingsManager.set('masterVolume', v);
        this._applyBgmVolume();
    }

    static setMusicVolume(v) {
        SettingsManager.set('musicVolume', v);
        this._applyBgmVolume();
    }

    static setSfxVolume(v) {
        SettingsManager.set('sfxVolume', v);
    }

    static muteMusic(val) {
        SettingsManager.set('muteMusic', !!val);
        if (val) this.stopBgm();
    }

    static muteSfx(val) {
        SettingsManager.set('muteSfx', !!val);
    }

    static _applyBgmVolume() {
        if (!this._bgmInstance) return;
        const s = SettingsManager.load();
        this._bgmInstance.setVolume((s.masterVolume ?? 1) * (s.musicVolume ?? 0.8));
    }
}