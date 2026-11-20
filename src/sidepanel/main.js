/**
 * Desk-Admin - Main Sidepanel Orchestrator (OKAMI, VISIO, CODIUM & LEX)
 * Ponto de coordenação central modular para os 4 modos da Bancada:
 *  1. PDF (Modo Padrão e Prioritário)
 *  2. Conversor Local
 *  3. Texto, CSV, JSON & LGPD
 *  4. Imagens
 *
 * 100% Client-Side, zero telemetria, zero scripts remotos.
 */

import { PdfWorkbenchController } from './modules/pdf-workbench/pdf-controller.js';
import { ConverterController } from './modules/converter/converter-controller.js';
import { LgpdWorkbenchController } from './modules/lgpd-workbench/lgpd-controller.js';
import { MediaCompressorController } from './modules/media-compressor/media-compressor-controller.js';
import { soundFx } from '../utils/sound-fx.js';

const MODES = ['desk', 'pdf', 'converter', 'compressor', 'text'];

/**
 * Cena aquática contínua com bolhas ambientes e bolhas emitidas pelos cartões.
 */
class DeskParticleEngine {
  constructor(canvas) {
    this.canvas = canvas;
    if (!canvas) return;
    this.ctx = canvas.getContext('2d');
    this.bubbles = [];
    this.animId = null;
    this.isActive = false;

    this.focus = null;

    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.resize = this.resize.bind(this);
    this.loop = this.loop.bind(this);

    this.init();
  }

  init() {
    if (!this.canvas) return;
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(this.dpr, this.dpr);

    this._createBubbles();
  }

  _createBubbles() {
    const count = Math.min(32, Math.max(10, Math.floor(this.width / 62)));
    this.bubbles = [];
    for (let i = 0; i < count; i++) {
      this.bubbles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        radius: Math.random() * 6 + 2.5,
        rise: Math.random() * 0.75 + 0.3,
        drift: Math.random() * 0.65 + 0.25,
        phase: Math.random() * Math.PI * 2,
        alpha: Math.random() * 0.3 + 0.42,
        emitted: false
      });
    }
  }

  setFocusPoint(x, y, mode, cardWidth, cardHeight) {
    const isNewFocus = !this.focus || this.focus.mode !== mode;
    this.focus = { x, y, mode };
    if (isNewFocus) this._emitButtonBubbles(x, y, cardWidth, cardHeight);
  }

  clearFocus() {
    this.focus = null;
  }

  _emitButtonBubbles(x, y, cardWidth = 260, cardHeight = 150) {
    for (let index = 0; index < 8; index++) {
      const side = index % 2 === 0 ? -1 : 1;
      const radius = Math.random() * 3.4 + 2.1;
      this.bubbles.push({
        x: x + side * (cardWidth / 2 + radius + 2 + Math.random() * 5),
        y: y + cardHeight * (0.1 + Math.random() * 0.36),
        radius,
        rise: Math.random() * 0.95 + 0.85,
        drift: Math.random() * 0.8 + 0.45,
        phase: Math.random() * Math.PI * 2,
        alpha: Math.random() * 0.2 + 0.6,
        emitted: true,
        age: 0,
        life: Math.random() * 1.4 + 2.2,
        direction: side
      });
    }
  }

  emitImportBubbles(x, y) {
    if (!this.width || !this.height) return;
    const count = 34;
    for (let index = 0; index < count; index++) {
      const spread = Math.random() * 115 - 57.5;
      const radius = Math.random() * 5.4 + 3.2;
      this.bubbles.push({
        x: Math.max(0, Math.min(this.width, x + spread)),
        y: y + Math.random() * 38 - 12,
        radius,
        rise: Math.random() * 1.35 + 1.15,
        drift: Math.random() * 1.1 + .55,
        phase: Math.random() * Math.PI * 2,
        alpha: Math.random() * .18 + .64,
        emitted: true,
        age: 0,
        life: Math.random() * 1.8 + 2.8,
        direction: Math.random() < .5 ? -1 : 1
      });
    }
  }

  resume() {
    if (this.isActive || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.isActive = true;
    this.resize();
    if (this.bubbles.length === 0) {
      this._createBubbles();
    }
    this.loop();
  }

  pause() {
    this.isActive = false;
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    if (this.ctx && this.width && this.height) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  loop() {
    if (!this.isActive) return;

    this.ctx.clearRect(0, 0, this.width, this.height);
    this._drawBubbles();

    this.animId = requestAnimationFrame(this.loop);
  }

  _drawBubbles() {
    const darkTheme = document.body.dataset.studioTheme === 'dark';
    if (!darkTheme) {
      this.bubbles = this.bubbles.filter((bubble) => !bubble.emitted);
      return;
    }
    const [bubbleR, bubbleG, bubbleB] = [131, 208, 224];
    for (let index = this.bubbles.length - 1; index >= 0; index--) {
      const bubble = this.bubbles[index];
      bubble.phase += bubble.drift * 0.018;
      bubble.y -= bubble.rise;
      bubble.x += Math.sin(bubble.phase) * bubble.drift * 0.32 + (bubble.direction || 0) * (bubble.emitted ? 0.08 : 0);
      if (bubble.emitted) {
        bubble.age += 1 / 60;
        if (bubble.age >= bubble.life) {
          this.bubbles.splice(index, 1);
          continue;
        }
      }
      if (bubble.y < -bubble.radius * 2) {
        if (bubble.emitted) {
          this.bubbles.splice(index, 1);
          continue;
        }
        bubble.y = this.height + bubble.radius * 2;
        bubble.x = Math.random() * this.width;
      }
      const wobble = Math.sin(bubble.phase * 0.7) * bubble.radius * 0.08;
      const radius = bubble.radius + wobble;
      const fade = bubble.emitted ? Math.min(1, (bubble.life - bubble.age) / 0.6) : 1;
      const alpha = bubble.alpha * fade;
      if (!bubble.emitted) {
        this.ctx.beginPath();
        this.ctx.arc(bubble.x, bubble.y, radius, 0, Math.PI * 2);
        this.ctx.strokeStyle = `rgba(${bubbleR}, ${bubbleG}, ${bubbleB}, ${alpha})`;
        this.ctx.lineWidth = 0.75;
        this.ctx.stroke();
        continue;
      }
      const sphere = this.ctx.createRadialGradient(
        bubble.x - radius * 0.34, bubble.y - radius * 0.38, radius * 0.05,
        bubble.x, bubble.y, radius
      );
      sphere.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.64})`);
      sphere.addColorStop(.55, `rgba(${bubbleR}, ${bubbleG}, ${bubbleB}, ${alpha * 0.18})`);
      sphere.addColorStop(1, `rgba(${bubbleR}, ${bubbleG}, ${bubbleB}, ${alpha * 0.42})`);
      this.ctx.beginPath();
      this.ctx.arc(bubble.x, bubble.y, radius, 0, Math.PI * 2);
      this.ctx.fillStyle = sphere;
      this.ctx.fill();
      this.ctx.strokeStyle = `rgba(${bubbleR}, ${bubbleG}, ${bubbleB}, ${alpha * 0.78})`;
      this.ctx.lineWidth = Math.max(.8, radius * .09);
      this.ctx.stroke();
      this.ctx.beginPath();
      this.ctx.ellipse(bubble.x - radius * .32, bubble.y - radius * .34, radius * .16, radius * .1, -.55, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(255, 255, 255, ${alpha * .78})`;
      this.ctx.fill();
    }
  }

}

class DeskAdminOrchestrator {
  constructor() {
    this.activeMode = 'desk';
    this.toastTimer = null;
    this.particleEngine = null;

    this.el = {
      modePanels: document.querySelectorAll('[data-mode-panel]'),
      deskCards: document.querySelectorAll('[data-desk-card]'),
      backToDeskBtns: document.querySelectorAll('[data-action="back-to-desk"]'),
      toastBanner: document.getElementById('toast-banner'),
      toastMessage: document.getElementById('toast-message'),
      btnToastClose: document.getElementById('btn-toast-close')
    };

    const showToastBound = (msg) => this.showToast(msg);

    // Instancia controladores modulares isolados por domínio
    this.pdfController = new PdfWorkbenchController({
      showToast: showToastBound
    });

    this.converterController = new ConverterController({
      showToast: showToastBound
    });

    this.lgpdController = new LgpdWorkbenchController({
      showToast: showToastBound
    });

    this.compressorController = new MediaCompressorController({
      showToast: showToastBound
    });
  }

  async init() {
    // Inicializa motor de partículas do background
    const canvas = document.getElementById('desk-particles-canvas');
    if (canvas) {
      this.particleEngine = new DeskParticleEngine(canvas);
    }

    this._bindNavigation();
    
    // Detecta se foi solicitada uma bancada específica via query param (ex: transição de tela cheia)
    const urlParams = new URLSearchParams(window.location.search);
    const requestedView = urlParams.get('view');
    if (requestedView && MODES.includes(requestedView)) {
      this.switchMode(requestedView);
    } else {
      // Inicia na Mesa de Trabalho por padrão (PR08)
      this.switchMode('desk');
    }
  }

  _bindNavigation() {
    // Botões da Mesa de Trabalho: campo de partículas localizado + navegação
    this.el.deskCards.forEach((card) => {
      const targetMode = card.getAttribute('data-desk-card');

      card.addEventListener('mouseenter', () => {
        soundFx.playHover();
      });

      // Clique com transição cinemática de Zoom Portal em Tela Cheia
      card.addEventListener('click', () => {
        soundFx.playClick();
        if (targetMode && MODES.includes(targetMode)) {
          this.triggerPortalTransition(card, targetMode);
        }
      });
    });

    // Botões de retorno à Mesa
    this.el.backToDeskBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFx.playClick();
        this.switchMode('desk');
      });
    });

    // Controle Global de Áudio Sintetizado (PR 26 - Sound FX System)
    const btnSoundToggle = document.getElementById('btn-sound-toggle');
    const soundIcon = document.getElementById('sound-icon');
    btnSoundToggle?.addEventListener('click', () => {
      const isEnabled = soundFx.toggleSound();
      if (soundIcon) {
        soundIcon.textContent = isEnabled ? '🔊' : '🔇';
      }
      btnSoundToggle.title = isEnabled ? 'Desativar Efeitos Sonoros' : 'Ativar Efeitos Sonoros';
      btnSoundToggle.setAttribute('aria-label', btnSoundToggle.title);
      if (isEnabled) soundFx.playSuccess();
    });

    // Motor Global de Efeitos Sonoros Táteis por Delegação (PR 26 — Todas as Páginas e Botões)
    let lastHoveredEl = null;
    document.addEventListener('mouseover', (e) => {
      const target = e.target.closest(
        'button, [role="button"], .desk-card, .conv-hub-card, .comp-hub-card, .comp-preset-pill, .lgpd-matrix-btn, .btn-segment, .btn-tb, .footer-link-btn, .footer-author-btn, .conv-preset-card, .btn-tool-xs, .btn-return-desk, .btn-open-fulltab, .doc-header-actions button, .lgpd-stage-actions button'
      );
      if (target && target !== lastHoveredEl) {
        lastHoveredEl = target;
        soundFx.playHover();
      }
    });
    document.addEventListener('mouseout', (e) => {
      if (lastHoveredEl && !lastHoveredEl.contains(e.relatedTarget)) {
        lastHoveredEl = null;
      }
    });

    // Modal Sobre o Desenvolvedor (PR20 - Victor Ladislau Viana)
    const modalAbout = document.getElementById('developer-about-modal');
    const btnCloseAbout = document.getElementById('btn-about-close');
    const backdropAbout = document.getElementById('about-modal-backdrop');
    const aboutTriggers = document.querySelectorAll('[data-action="open-about"]');

    const openAbout = () => {
      if (modalAbout) {
        modalAbout.hidden = false;
      }
    };

    const closeAbout = () => {
      if (modalAbout) {
        modalAbout.hidden = true;
      }
    };

    btnCloseAbout?.addEventListener('click', closeAbout);
    backdropAbout?.addEventListener('click', closeAbout);
    aboutTriggers.forEach((trigger) => {
      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        openAbout();
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalAbout && !modalAbout.hidden) {
        closeAbout();
      }
    });

    // Abertura em Tela Cheia / Nova Aba (PR15 - Preserva a bancada ativa)
    const openInFullTab = () => {
      try {
        const currentMode = this.activeMode || 'desk';
        const targetQuery = currentMode !== 'desk'
          ? `?mode=tab&view=${encodeURIComponent(currentMode)}`
          : '?mode=tab';

        if (typeof chrome !== 'undefined' && chrome.tabs?.create && chrome.runtime?.getURL) {
          chrome.tabs.create(
            { url: chrome.runtime.getURL(`src/sidepanel/sidepanel.html${targetQuery}`) },
            () => {
              window.close();
            }
          );
          setTimeout(() => {
            try { window.close(); } catch (_) { }
          }, 150);
        } else {
          window.open(window.location.href.split('?')[0] + targetQuery, '_blank');
          window.close();
        }
      } catch (err) {
        console.error('Falha ao abrir em tela cheia:', err);
      }
    };

    document.getElementById('btn-open-fulltab')?.addEventListener('click', openInFullTab);
    document.querySelectorAll('[data-action="open-fulltab"]').forEach(btn => {
      btn.addEventListener('click', openInFullTab);
    });

    // Detecta se já está rodando em modo aba cheia para suprimir botões redundantes
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('mode') === 'tab' || window.location.hash === '#tab') {
      document.body.classList.add('is-tab-mode');
    }

    this.el.btnToastClose?.addEventListener('click', () => this.hideToast());
  }

  /**
   * Transição Hipnótica de Portal: O ícone gira e expande cobrindo a tela
   * @param {HTMLElement} card
   * @param {'pdf'|'converter'|'compressor'|'text'} targetMode
   */
  triggerPortalTransition(card, targetMode) {
    // Short CSS entrance respects reduced motion.
    this.switchMode(targetMode);
  }

  /**
   * Alterna de forma imediata e previsível entre a Mesa e os modos da bancada
   * @param {'desk'|'pdf'|'converter'|'compressor'|'text'} mode
   */
  switchMode(mode) {
    if (!MODES.includes(mode)) return;
    this.activeMode = mode;
    document.body.setAttribute('data-active-mode', mode);

    this.el.modePanels.forEach((panel) => {
      const isMatch = panel.getAttribute('data-mode-panel') === mode;
      panel.hidden = !isMatch;
      panel.classList.toggle('active', isMatch);
    });

    const globalBack = document.getElementById('btn-return-desk-global');
    if (globalBack) globalBack.hidden = mode === 'desk';

    // O ambiente aquático acompanha a Mesa e todas as bancadas.
    if (this.particleEngine) {
      this.particleEngine.clearFocus();
      this.particleEngine.resume();
    }
  }

  showToast(message) {
    if (!this.el.toastBanner || !this.el.toastMessage) return;
    this.el.toastMessage.textContent = message;
    this.el.toastBanner.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.hideToast(), 4000);
  }

  hideToast() {
    if (!this.el.toastBanner) return;
    this.el.toastBanner.hidden = true;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const app = new DeskAdminOrchestrator();
  app.init().then(() => initStudio(app));
});

import { initStudio } from './studio.js';
