// ToastManager — zero dependência de CSS externo.
// Todos os estilos são inline para garantir que os toasts aparecem
// em qualquer ambiente (mesmo sem stylesheet carregada).

const TYPES = {
    success: { bg: '#1a2e22', border: '#4caf7d', icon: '✓', label: '#4caf7d' },
    error:   { bg: '#2e1a1a', border: '#e36363', icon: '✗', label: '#e36363' },
    warning: { bg: '#2e2318', border: '#e3a063', icon: '⚠', label: '#e3a063' },
    info:    { bg: '#1a2233', border: '#5b9bd5', icon: 'ℹ', label: '#5b9bd5' },
};

const CONTAINER_ID = 'vyron-toast-container';
const MAX_VISIBLE   = 5;

export default class ToastManager {
    static _queue    = [];
    static _active   = [];

    // ── API pública ──────────────────────────────────────────────────────────

    static success(msg, duration = 3000) { this.show(msg, 'success', duration); }
    static error  (msg, duration = 3500) { this.show(msg, 'error',   duration); }
    static warning(msg, duration = 3200) { this.show(msg, 'warning', duration); }
    static info   (msg, duration = 3000) { this.show(msg, 'info',    duration); }

    static show(message, type = 'info', duration = 3000) {
        if (this._active.length >= MAX_VISIBLE) {
            this._queue.push({ message, type, duration });
            return;
        }
        this._render(message, type, duration);
    }

    static clear() {
        this._queue  = [];
        this._active = [];
        const c = document.getElementById(CONTAINER_ID);
        if (c) c.innerHTML = '';
    }

    // ── Internos ─────────────────────────────────────────────────────────────

    static _getContainer() {
        let c = document.getElementById(CONTAINER_ID);
        if (c) return c;

        c = document.createElement('div');
        c.id = CONTAINER_ID;
        Object.assign(c.style, {
            position:      'fixed',
            top:           '20px',
            right:         '20px',
            zIndex:        '99999',
            display:       'flex',
            flexDirection: 'column',
            gap:           '10px',
            pointerEvents: 'none',
            fontFamily:    'Arial, sans-serif',
        });
        document.body.appendChild(c);
        return c;
    }

    static _render(message, type, duration) {
        const cfg       = TYPES[type] ?? TYPES.info;
        const container = this._getContainer();

        // ── Wrapper (para animar entrada/saída sem afetar o layout) ──────────
        const wrapper = document.createElement('div');
        Object.assign(wrapper.style, {
            overflow:   'hidden',
            maxHeight:  '200px',
            transition: 'max-height 0.35s ease, opacity 0.35s ease, transform 0.35s ease',
            opacity:    '0',
            transform:  'translateX(60px)',
            pointerEvents: 'auto',
        });

        // ── Card do toast ─────────────────────────────────────────────────────
        const toast = document.createElement('div');
        Object.assign(toast.style, {
            display:         'flex',
            alignItems:      'flex-start',
            gap:             '12px',
            padding:         '12px 16px',
            background:      cfg.bg,
            border:          `1px solid ${cfg.border}`,
            borderLeft:      `4px solid ${cfg.border}`,
            borderRadius:    '8px',
            boxShadow:       '0 4px 24px rgba(0,0,0,0.6)',
            minWidth:        '260px',
            maxWidth:        '380px',
            backdropFilter:  'blur(4px)',
            cursor:          'pointer',
        });

        // ── Ícone ─────────────────────────────────────────────────────────────
        const icon = document.createElement('span');
        Object.assign(icon.style, {
            fontSize:   '18px',
            color:      cfg.label,
            lineHeight: '1.4',
            flexShrink: '0',
            fontWeight: 'bold',
        });
        icon.textContent = cfg.icon;

        // ── Conteúdo ──────────────────────────────────────────────────────────
        const body = document.createElement('div');
        Object.assign(body.style, {
            display:       'flex',
            flexDirection: 'column',
            gap:           '2px',
            flex:          '1',
        });

        const label = document.createElement('span');
        Object.assign(label.style, {
            fontSize:    '11px',
            fontWeight:  'bold',
            color:       cfg.label,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
        });
        label.textContent = type;

        const text = document.createElement('span');
        Object.assign(text.style, {
            fontSize:   '14px',
            color:      '#e8e8e8',
            lineHeight: '1.4',
        });
        text.textContent = message;

        body.appendChild(label);
        body.appendChild(text);

        // ── Barra de progresso ────────────────────────────────────────────────
        const progressBar = document.createElement('div');
        Object.assign(progressBar.style, {
            position:   'absolute',
            bottom:     '0',
            left:       '0',
            height:     '3px',
            width:      '100%',
            background: cfg.border,
            borderRadius: '0 0 8px 8px',
            transformOrigin: 'left',
            transition: `transform ${duration}ms linear`,
        });
        toast.style.position = 'relative';
        toast.style.overflow = 'hidden';

        toast.appendChild(icon);
        toast.appendChild(body);
        toast.appendChild(progressBar);
        wrapper.appendChild(toast);
        container.appendChild(wrapper);

        this._active.push(wrapper);

        // ── Animar entrada ────────────────────────────────────────────────────
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                wrapper.style.opacity   = '1';
                wrapper.style.transform = 'translateX(0)';
                // Inicia barra de progresso
                progressBar.style.transform = 'scaleX(0)';
            });
        });

        // ── Fechar ao clicar ──────────────────────────────────────────────────
        toast.addEventListener('click', () => this._dismiss(wrapper));

        // ── Auto-dismiss ──────────────────────────────────────────────────────
        const timer = setTimeout(() => this._dismiss(wrapper), duration);

        // Pausa o timer no hover
        toast.addEventListener('mouseenter', () => {
            clearTimeout(timer);
            progressBar.style.transition = 'none';
        });
        toast.addEventListener('mouseleave', () => {
            // Retoma com o tempo restante estimado (simplificado: fecha em 1.5s)
            progressBar.style.transition = 'transform 1500ms linear';
            progressBar.style.transform  = 'scaleX(0)';
            setTimeout(() => this._dismiss(wrapper), 1500);
        });
    }

    static _dismiss(wrapper) {
        wrapper.style.opacity   = '0';
        wrapper.style.transform = 'translateX(60px)';
        wrapper.style.maxHeight = '0';

        setTimeout(() => {
            try { wrapper.remove(); } catch (e) {}
            this._active = this._active.filter(w => w !== wrapper);

            // Desenfileira o próximo se houver
            if (this._queue.length > 0) {
                const next = this._queue.shift();
                this._render(next.message, next.type, next.duration);
            }
        }, 400);
    }
}