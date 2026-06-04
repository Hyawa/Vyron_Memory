import * as Phaser from 'phaser';
const STORAGE_KEY = 'vyron_settings_v1';

export default class SettingsManager {
    static defaultSettings() {
        return {
            masterVolume: 1.0,
            musicVolume: 0.8,
            sfxVolume: 1.0,
            muteMusic: false,
            muteSfx: false,
            voiceStreaks: true,
            reducedMotion: false
        };
    }

    static load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return this.defaultSettings();
            const parsed = JSON.parse(raw);
            return Object.assign(this.defaultSettings(), parsed);
        } catch (e) {
            console.warn('Failed to load settings, using defaults.', e);
            return this.defaultSettings();
        }
    }

    static save(settings) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        } catch (e) {
            console.warn('Failed to save settings', e);
        }
    }

    static get(key) {
        const s = this.load();
        return s[key];
    }

    static set(key, value) {
        const s = this.load();
        s[key] = value;
        this.save(s);
    }

    static reset() {
        const def = this.defaultSettings();
        this.save(def);
        return def;
    }
}
