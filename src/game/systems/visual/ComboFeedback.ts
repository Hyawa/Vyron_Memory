import * as Phaser from 'phaser';

export default class ComboFeedback {
    constructor() {
        this.container = document.getElementById('combo-container');
        if (!this.container) {
            this.container = document.createElement('div');
            this.container.id = 'combo-container';
            this.container.className = 'combo-overlay';
            document.body.appendChild(this.container);
        }
    }

    show(text) {
        const el = document.createElement('div');
        el.className = 'combo-badge enter';
        el.innerText = text;
        this.container.appendChild(el);

        // Animate out after a short time
        setTimeout(() => {
            el.classList.remove('enter');
            el.classList.add('leave');
            setTimeout(() => this.container.removeChild(el), 350);
        }, 900);
    }
}
