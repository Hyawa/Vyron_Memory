import * as Phaser from 'phaser';

// TODO: substituir por SettingsManager.load() quando integrado
const MOCK_SETTINGS = {
    masterVolume: 0.8,
    musicVolume:  0.6,
    sfxVolume:    0.7,
    muteMusic:    false,
    muteSfx:      false,
    voiceStreaks:  true,
    reducedMotion: false,
};

export class OptionsScene extends Phaser.Scene {
    constructor() {
        super({ key: 'OptionsScene' });
        this._container     = null;
        this._feedbackTimer = null;
    }

    create() {
        this.cameras.main.setBackgroundColor(0x040218);
        this.events.once('shutdown', this.shutdown, this);
        this.buildUI();
    }

    // ─────────────────────────────────────────────
    // UI
    // ─────────────────────────────────────────────
    buildUI() {
        this.cleanupUI();

        // TODO: const settings = SettingsManager.load();
        const settings = { ...MOCK_SETTINGS };

        const container = document.createElement('div');
        container.id = 'options-ui';

        container.innerHTML = `
            <style>
            #options-ui {
                position: fixed;
                inset: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 100;
                pointer-events: none;
                font-family: 'Segoe UI', sans-serif;
            }

            .vyron-options {
                width: 100%;
                max-width: 600px;
                padding: 0 16px;
                pointer-events: all;
            }

            .vyron-options__card {
                background: linear-gradient(180deg, #0b0f1b, #0f1226);
                border-radius: 14px;
                box-shadow: 0 12px 40px rgba(0,0,0,0.6);
                color: #fff;
                padding: 28px;
                display: flex;
                flex-direction: column;
                gap: 20px;
            }

            /* ── Cabeçalho ── */
            .vyron-options__header {
                display: flex;
                align-items: center;
                justify-content: space-between;
            }

            .vyron-options__title {
                font-size: 22px;
                font-weight: 700;
                margin: 0;
            }

            /* ── Seções ── */
            .vyron-options__section {
                display: flex;
                flex-direction: column;
                gap: 14px;
            }

            .vyron-options__section-label {
                font-size: 11px;
                font-weight: 700;
                letter-spacing: 0.1em;
                text-transform: uppercase;
                color: #6ee7b7;
                margin-bottom: 2px;
            }

            /* ── Sliders ── */
            .vyron-slider-group {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }

            .vyron-slider-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 14px;
            }

            .vyron-slider-value {
                font-size: 13px;
                color: #bdb8d6;
                min-width: 36px;
                text-align: right;
            }

            input[type="range"] {
                width: 100%;
                accent-color: #6ee7b7;
                cursor: pointer;
            }

            /* ── Toggles ── */
            .vyron-toggles-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 12px;
            }

            .vyron-toggle-group label {
                display: flex;
                align-items: center;
                justify-content: space-between;
                background: rgba(255,255,255,0.03);
                border-radius: 10px;
                padding: 10px 14px;
                font-size: 14px;
                cursor: pointer;
                user-select: none;
            }

            .vyron-toggle-group input[type="checkbox"] {
                display: none;
            }

            .vyron-toggle-switch {
                width: 36px;
                height: 20px;
                background: rgba(255,255,255,0.1);
                border-radius: 20px;
                position: relative;
                transition: background 0.2s;
                flex-shrink: 0;
            }

            .vyron-toggle-switch::after {
                content: '';
                position: absolute;
                width: 14px;
                height: 14px;
                border-radius: 50%;
                background: #fff;
                top: 3px;
                left: 3px;
                transition: transform 0.2s;
            }

            .vyron-toggle-group input:checked + .vyron-toggle-switch {
                background: #6ee7b7;
            }

            .vyron-toggle-group input:checked + .vyron-toggle-switch::after {
                transform: translateX(16px);
            }

            /* ── Botões ── */
            .vyron-options__actions {
                display: flex;
                gap: 12px;
                justify-content: flex-end;
            }

            .vyron-btn {
                padding: 10px 20px;
                border-radius: 10px;
                border: none;
                background: #6ee7b7;
                color: #071018;
                font-weight: 700;
                font-size: 14px;
                cursor: pointer;
                transition: opacity 0.15s;
            }

            .vyron-btn:hover { opacity: 0.85; }

            .vyron-ghost {
                background: transparent;
                border: 1px solid rgba(255,255,255,0.1);
                color: #fff;
            }

            /* ── Feedback ── */
            .vyron-feedback {
                font-size: 13px;
                color: #6ee7b7;
                text-align: right;
                min-height: 18px;
                opacity: 0;
                transition: opacity 0.2s;
            }

            .vyron-feedback.show { opacity: 1; }

            @media (max-width: 480px) {
                .vyron-toggles-grid { grid-template-columns: 1fr; }
            }
            </style>

            <div class="vyron-options">
                <div class="vyron-options__card">

                    <div class="vyron-options__header">
                        <h2 class="vyron-options__title">Configurações</h2>
                    </div>

                    <!-- Volume -->
                    <div class="vyron-options__section">
                        <div class="vyron-options__section-label">Áudio</div>

                        <div class="vyron-slider-group">
                            <div class="vyron-slider-row">
                                <span>Volume Master</span>
                                <span class="vyron-slider-value" id="masterVolumeValue">${Math.round(settings.masterVolume * 100)}%</span>
                            </div>
                            <input id="masterVolume" type="range" min="0" max="100" value="${Math.round(settings.masterVolume * 100)}">
                        </div>

                        <div class="vyron-slider-group">
                            <div class="vyron-slider-row">
                                <span>Música</span>
                                <span class="vyron-slider-value" id="musicVolumeValue">${Math.round(settings.musicVolume * 100)}%</span>
                            </div>
                            <input id="musicVolume" type="range" min="0" max="100" value="${Math.round(settings.musicVolume * 100)}">
                        </div>

                        <div class="vyron-slider-group">
                            <div class="vyron-slider-row">
                                <span>Efeitos</span>
                                <span class="vyron-slider-value" id="sfxVolumeValue">${Math.round(settings.sfxVolume * 100)}%</span>
                            </div>
                            <input id="sfxVolume" type="range" min="0" max="100" value="${Math.round(settings.sfxVolume * 100)}">
                        </div>

                        <div class="vyron-toggles-grid">
                            <div class="vyron-toggle-group">
                                <label>
                                    <span>Mute Música</span>
                                    <input id="muteMusic" type="checkbox" ${settings.muteMusic ? 'checked' : ''}>
                                    <div class="vyron-toggle-switch"></div>
                                </label>
                            </div>
                            <div class="vyron-toggle-group">
                                <label>
                                    <span>Mute Efeitos</span>
                                    <input id="muteSfx" type="checkbox" ${settings.muteSfx ? 'checked' : ''}>
                                    <div class="vyron-toggle-switch"></div>
                                </label>
                            </div>
                        </div>
                    </div>

                    <!-- Gameplay -->
                    <div class="vyron-options__section">
                        <div class="vyron-options__section-label">Gameplay</div>

                        <div class="vyron-toggles-grid">
                            <div class="vyron-toggle-group">
                                <label>
                                    <span>Voice Streaks</span>
                                    <input id="voiceStreaks" type="checkbox" ${settings.voiceStreaks ? 'checked' : ''}>
                                    <div class="vyron-toggle-switch"></div>
                                </label>
                            </div>
                            <div class="vyron-toggle-group">
                                <label>
                                    <span>Menos Movimento</span>
                                    <input id="reducedMotion" type="checkbox" ${settings.reducedMotion ? 'checked' : ''}>
                                    <div class="vyron-toggle-switch"></div>
                                </label>
                            </div>
                        </div>
                    </div>

                    <!-- Feedback + ações -->
                    <div class="vyron-feedback" id="optionsFeedback"></div>

                    <div class="vyron-options__actions">
                        <button id="resetBtn"  class="vyron-btn vyron-ghost">Restaurar Padrões</button>
                        <button id="backBtn"   class="vyron-btn">Voltar</button>
                    </div>

                </div>
            </div>
        `;

        document.body.appendChild(container);
        this._container = container;
        this.bindEvents(container);
    }

    // ─────────────────────────────────────────────
    // Eventos
    // ─────────────────────────────────────────────
    bindEvents(container) {
        const get = (id) => container.querySelector(id);

        // Sliders
        const sliders = [
            { input: get('#masterVolume'), label: get('#masterVolumeValue') },
            { input: get('#musicVolume'),  label: get('#musicVolumeValue')  },
            { input: get('#sfxVolume'),    label: get('#sfxVolumeValue')    },
        ];

        sliders.forEach(({ input, label }) => {
            input.addEventListener('input', () => {
                label.textContent = `${input.value}%`;
                this.onSettingsChange(container);
            });
        });

        // Toggles
        ['#muteMusic', '#muteSfx', '#voiceStreaks', '#reducedMotion'].forEach(id => {
            get(id).addEventListener('change', () => this.onSettingsChange(container));
        });

        // Restaurar padrões
        get('#resetBtn').addEventListener('click', () => {
            // TODO: AudioManager.playSfx('button_click')
            const confirmed = confirm('Restaurar todas as configurações para o padrão?');
            if (!confirmed) return;
            // TODO: SettingsManager.reset()
            this.showFeedback('✓ Configurações restauradas');
            this.scene.restart();
        });

        // Voltar
        get('#backBtn').addEventListener('click', () => {
            // TODO: AudioManager.playSfx('button_click')
            this.scene.start('MainMenu');
        });
    }

    // ─────────────────────────────────────────────
    // Handlers
    // ─────────────────────────────────────────────
    onSettingsChange(container) {
        const get = (id) => container.querySelector(id);

        const s = {
            masterVolume:  get('#masterVolume').value / 100,
            musicVolume:   get('#musicVolume').value  / 100,
            sfxVolume:     get('#sfxVolume').value    / 100,
            muteMusic:     get('#muteMusic').checked,
            muteSfx:       get('#muteSfx').checked,
            voiceStreaks:  get('#voiceStreaks').checked,
            reducedMotion: get('#reducedMotion').checked,
        };

        // TODO: SettingsManager.save(s)
        // TODO: AudioManager.setMasterVolume(s.masterVolume)
        // TODO: AudioManager.setMusicVolume(s.musicVolume)
        // TODO: AudioManager.setSfxVolume(s.sfxVolume)
        // TODO: AudioManager.muteMusic(s.muteMusic)
        // TODO: AudioManager.muteSfx(s.muteSfx)

        console.log('[OptionsScene] settings changed (mock):', s);
        this.showFeedback('✓ Configurações salvas');
    }

    // ─────────────────────────────────────────────
    // Helpers
    // ─────────────────────────────────────────────
    showFeedback(msg) {
        if (!this._container) return;
        const el = this._container.querySelector('#optionsFeedback');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(this._feedbackTimer);
        this._feedbackTimer = setTimeout(() => el.classList.remove('show'), 2000);
    }

    // ─────────────────────────────────────────────
    // Cleanup
    // ─────────────────────────────────────────────
    cleanupUI() {
        document.getElementById('options-ui')?.remove();
        this._container = null;
        clearTimeout(this._feedbackTimer);
    }

    shutdown() {
        this.cleanupUI();
    }

    destroy() {
        this.cleanupUI();
        super.destroy?.();
    }
}