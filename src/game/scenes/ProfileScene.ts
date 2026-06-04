import * as Phaser from 'phaser';

// TODO: substituir por dados reais vindos do launcher/AuthManager
const MOCK_PROFILE = {
    username: 'Ryuken',
    email: 'ryuken@mnemoria.gg',
    avatar: 'assets/images/ui/default_avatar.png',
    pdl: 1240,
    xp: 8750,
};

export class ProfileScene extends Phaser.Scene {
    constructor() {
        super({ key: 'ProfileScene' });
        this._container = null;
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

        const container = document.createElement('div');
        container.id = 'profile-ui';

        container.innerHTML = `
            <style>
            #profile-ui {
                position: fixed;
                inset: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 100;
                pointer-events: none;
            }
            .vyron-profile {
                width: 100%;
                max-width: 900px;
                padding: 0 16px;
                pointer-events: all;
                font-family: 'Segoe UI', sans-serif;
            }
            .vyron-profile__card {
                display: flex;
                gap: 22px;
                align-items: center;
                background: linear-gradient(180deg, #0b0f1b, #0f1226);
                padding: 26px;
                border-radius: 14px;
                box-shadow: 0 12px 40px rgba(0,0,0,0.6);
                color: #fff;
            }
            .vyron-avatar {
                width: 140px;
                height: 140px;
                border-radius: 14px;
                flex: 0 0 140px;
                object-fit: cover;
                border: 2px solid rgba(255,255,255,0.06);
            }
            .vyron-body {
                flex: 1;
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .vyron-username { font-size: 26px; font-weight: 700; }
            .vyron-email    { font-size: 13px; color: #bdb8d6; }
            .vyron-stats    { display: flex; gap: 12px; margin-top: 8px; }
            .vyron-stat {
                background: rgba(255,255,255,0.03);
                padding: 10px 14px;
                border-radius: 10px;
                font-size: 14px;
            }
            .vyron-actions  { display: flex; gap: 12px; margin-top: 16px; }
            .vyron-btn {
                padding: 10px 14px;
                border-radius: 10px;
                border: none;
                background: #6ee7b7;
                color: #071018;
                font-weight: 700;
                cursor: pointer;
            }
            .vyron-ghost {
                background: transparent;
                border: 1px solid rgba(255,255,255,0.06);
                color: #fff;
            }
            @media (max-width: 780px) {
                .vyron-profile__card { flex-direction: column; align-items: center; text-align: center; }
                .vyron-avatar { width: 110px; height: 110px; }
                .vyron-body   { align-items: center; }
            }
            </style>

            <div class="vyron-profile">
                <div class="vyron-profile__card">
                    <img id="avatar" class="vyron-avatar" src="${MOCK_PROFILE.avatar}" alt="avatar" />
                    <div class="vyron-body">
                        <div>
                            <div id="username" class="vyron-username">${MOCK_PROFILE.username}</div>
                            <div id="email"    class="vyron-email">${MOCK_PROFILE.email}</div>
                        </div>

                        <div class="vyron-stats">
                            <div class="vyron-stat">PDL: <span id="pdl">${MOCK_PROFILE.pdl}</span></div>
                            <div class="vyron-stat">XP: <span id="xp">${MOCK_PROFILE.xp}</span></div>
                        </div>

                        <div class="vyron-actions">
                            <button id="friendsBtn"     class="vyron-btn vyron-ghost">Ver Amigos</button>
                            <button id="leaderboardBtn" class="vyron-btn">Leaderboard</button>
                            <button id="backBtn"        class="vyron-btn vyron-ghost">Voltar</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(container);
        this._container = container;
        this.bindProfileEvents(container);
    }

    // ─────────────────────────────────────────────
    // Eventos
    // ─────────────────────────────────────────────
    bindProfileEvents(container) {
        const get = (id) => container.querySelector(id);

        get('#backBtn').addEventListener('click', () => {
            // TODO: AudioManager.playSfx('button_click')
            this.scene.start('MainMenu');
        });

        get('#friendsBtn').addEventListener('click', () => {
            // TODO: AudioManager.playSfx('button_click')
            // TODO: ToastManager.show('Funcionalidade de amigos (em breve)', 'info')
            console.log('[ProfileScene] amigos clicado (em breve)');
        });

        get('#leaderboardBtn').addEventListener('click', () => {
            // TODO: AudioManager.playSfx('button_click')
            // TODO: ToastManager.show('Leaderboard (em breve)', 'info')
            console.log('[ProfileScene] leaderboard clicado (em breve)');
        });
    }

    // ─────────────────────────────────────────────
    // Populate — chamar com dados reais do launcher
    // ─────────────────────────────────────────────
    populateProfile(profile) {
        if (!this._container) return;
        this._container.querySelector('#username').textContent = profile.username || 'Jogador';
        this._container.querySelector('#email').textContent    = profile.email    || '';
        this._container.querySelector('#pdl').textContent      = String(profile.pdl ?? 0);
        this._container.querySelector('#xp').textContent       = String(profile.xp  ?? 0);

        if (profile.avatar) {
            this._container.querySelector('#avatar').src = profile.avatar;
        }
    }

    // ─────────────────────────────────────────────
    // Cleanup
    // ─────────────────────────────────────────────
    cleanupUI() {
        document.getElementById('profile-ui')?.remove();
        this._container = null;
    }

    shutdown() {
        this.cleanupUI();
    }

    destroy() {
        this.cleanupUI();
        super.destroy?.();
    }
}