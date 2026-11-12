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

const CARD_COLORS = {
  pdf: { r: 239, g: 68, b: 68 },       // Vermelho vibrante
  text: { r: 16, g: 185, b: 129 },     // Verde Esmeralda
  compressor: { r: 2, g: 132, b: 199 }, // Azul Cerúleo
  converter: { r: 245, g: 158, b: 11 }  // Âmbar Dourado
};

/**
 * Motor de Partículas Reativas em Canvas (PR19.1 - Victor, VISIO & CODIUM)
 * Efeito visual dinâmico com interpolação de cor em tempo real no hover dos cards.
 * Zero impacto em background: pausa em 0% CPU quando fora da Mesa.
 */
class DeskParticleEngine {
  constructor(canvas) {
    this.canvas = canvas;
    if (!canvas) return;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.animId = null;
    this.isActive = false;

    // Cores de base e interpolação (lerp)
    this.baseRGB = { r: 148, g: 163, b: 184 }; // Slate neutro elegante
    this.currentRGB = { ...this.baseRGB };
    this.targetRGB = { ...this.baseRGB };

    // Aura Luminosa de Fundo (PR19.2 - Visibilidade Vibrante)
    this.currentAuraAlpha = 0;
    this.targetAuraAlpha = 0;
    this.auraPos = { x: 0, y: 0 };
    this.targetAuraPos = { x: 0, y: 0 };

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
    this._createParticles();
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

    if (this.auraPos.x === 0 && this.auraPos.y === 0) {
      this.auraPos = { x: this.width / 2, y: this.height / 2 };
      this.targetAuraPos = { ...this.auraPos };
    }
  }

  _createParticles() {
    // Densidade calibrada para alta visibilidade sem poluir
    const count = Math.min(Math.max(Math.floor(this.width / 15), 45), 75);
    this.particles = [];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 0.7,
        vy: (Math.random() - 0.5) * 0.7,
        size: Math.random() * 2.8 + 2.2, // 2.2px a 5.0px (claramente visíveis)
        baseAlpha: Math.random() * 0.35 + 0.35,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  setTargetColor(r, g, b, focalX, focalY) {
    this.targetRGB = { r, g, b };
    this.targetAuraAlpha = 0.75; // Aura bem evidente e nítida
    if (typeof focalX === 'number' && typeof focalY === 'number') {
      this.targetAuraPos = { x: focalX, y: focalY };
    }
  }

  resetTargetColor() {
    this.targetRGB = { ...this.baseRGB };
    this.targetAuraAlpha = 0;
  }

  resume() {
    if (this.isActive) return;
    this.isActive = true;
    this.resize();
    if (this.particles.length === 0) {
      this._createParticles();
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

    // Interpolação suave e responsiva de cor e aura
    this.currentRGB.r += (this.targetRGB.r - this.currentRGB.r) * 0.09;
    this.currentRGB.g += (this.targetRGB.g - this.currentRGB.g) * 0.09;
    this.currentRGB.b += (this.targetRGB.b - this.currentRGB.b) * 0.09;

    this.currentAuraAlpha += (this.targetAuraAlpha - this.currentAuraAlpha) * 0.08;
    this.auraPos.x += (this.targetAuraPos.x - this.auraPos.x) * 0.1;
    this.auraPos.y += (this.targetAuraPos.y - this.auraPos.y) * 0.1;

    const r = Math.round(this.currentRGB.r);
    const g = Math.round(this.currentRGB.g);
    const b = Math.round(this.currentRGB.b);

    this.ctx.clearRect(0, 0, this.width, this.height);

    // 1. AURA AMBIENTE RADIAL EXPANSIVA (Glow atmosférico que muda de cor de forma inconfundível)
    if (this.currentAuraAlpha > 0.01) {
      const auraRadius = Math.max(this.width, this.height) * 0.75;
      const auraGradient = this.ctx.createRadialGradient(
        this.auraPos.x, this.auraPos.y, 30,
        this.auraPos.x, this.auraPos.y, auraRadius
      );
      auraGradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${this.currentAuraAlpha * 0.22})`);
      auraGradient.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${this.currentAuraAlpha * 0.11})`);
      auraGradient.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, ${this.currentAuraAlpha * 0.03})`);
      auraGradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      this.ctx.fillStyle = auraGradient;
      this.ctx.fillRect(0, 0, this.width, this.height);
    }

    const maxDist = 120;
    const len = this.particles.length;

    // 2. Linhas conectivas com brilho e espessura nítidos
    for (let i = 0; i < len; i++) {
      const p1 = this.particles[i];
      for (let j = i + 1; j < len; j++) {
        const p2 = this.particles[j];
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < maxDist) {
          const proximity = 1 - dist / maxDist;
          const lineAlpha = proximity * (0.22 + this.currentAuraAlpha * 0.38);
          this.ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${lineAlpha})`;
          this.ctx.lineWidth = 1.2 + this.currentAuraAlpha * 0.6;
          this.ctx.beginPath();
          this.ctx.moveTo(p1.x, p1.y);
          this.ctx.lineTo(p2.x, p2.y);
          this.ctx.stroke();
        }
      }
    }

    // 3. Pontos luminosos com pulso orgânico e halo
    const isThemed = this.currentAuraAlpha > 0.05;
    for (let i = 0; i < len; i++) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.phase += 0.035;

      if (p.x < 0) p.x = this.width;
      else if (p.x > this.width) p.x = 0;
      if (p.y < 0) p.y = this.height;
      else if (p.y > this.height) p.y = 0;

      const pulseSize = p.size + Math.sin(p.phase) * 0.8;
      const alpha = Math.min(1, p.baseAlpha + this.currentAuraAlpha * 0.38);

      // Desenha halo suave ao redor da partícula
      if (isThemed) {
        this.ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha * 0.4})`;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, pulseSize * 1.8, 0, Math.PI * 2);
        this.ctx.fill();
      }

      this.ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, pulseSize, 0, Math.PI * 2);
      this.ctx.fill();
    }

    this.animId = requestAnimationFrame(this.loop);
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
    // Botões da Mesa de Trabalho: Efeito Hover em Partículas + Zoom Portal no Clique (PR19.1)
    this.el.deskCards.forEach((card) => {
      const targetMode = card.getAttribute('data-desk-card');
      const color = CARD_COLORS[targetMode];

      // Quando o mouse passa por cima, as partículas e o background assumem a cor do ícone com aura focal
      card.addEventListener('mouseenter', () => {
        soundFx.playHover();
        if (color && this.particleEngine) {
          const rect = card.getBoundingClientRect();
          const canvasRect = this.particleEngine.canvas?.getBoundingClientRect();
          const focalX = canvasRect ? (rect.left + rect.width / 2) - canvasRect.left : rect.left + rect.width / 2;
          const focalY = canvasRect ? (rect.top + rect.height / 2) - canvasRect.top : rect.top + rect.height / 2;
          this.particleEngine.setTargetColor(color.r, color.g, color.b, focalX, focalY);
        }
      });

      card.addEventListener('mouseleave', () => {
        if (this.particleEngine) {
          this.particleEngine.resetTargetColor();
        }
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
    const icon = card.querySelector('.desk-card-icon');
    const overlay = document.getElementById('portal-transition-overlay');
    const morphCircle = document.getElementById('portal-morph-circle');
    const morphIcon = document.getElementById('portal-morph-icon');

    if (!overlay || !morphCircle || !icon) {
      this.switchMode(targetMode);
      return;
    }

    const rect = icon.getBoundingClientRect();
    const style = window.getComputedStyle(icon);

    morphCircle.style.left = `${rect.left}px`;
    morphCircle.style.top = `${rect.top}px`;
    morphCircle.style.width = `${rect.width}px`;
    morphCircle.style.height = `${rect.height}px`;
    morphCircle.style.background = style.background || style.backgroundColor;
    morphCircle.style.boxShadow = style.boxShadow;

    if (morphIcon) {
      morphIcon.innerHTML = icon.innerHTML;
    }

    overlay.hidden = false;
    overlay.style.opacity = '1';
    morphCircle.classList.remove('is-animating');
    // Força reflow no elemento
    void morphCircle.offsetWidth;
    morphCircle.classList.add('is-animating');

    // Ao cobrir a tela (380ms), alterna o painel no DOM e faz fade suave da cortina
    setTimeout(() => {
      this.switchMode(targetMode);
      overlay.style.opacity = '0';
      setTimeout(() => {
        overlay.hidden = true;
        morphCircle.classList.remove('is-animating');
      }, 240);
    }, 380);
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

    // Motor de partículas: ativo na Mesa de Trabalho, pausado nas bancadas para máxima legibilidade
    if (this.particleEngine) {
      if (mode === 'desk') {
        this.particleEngine.resume();
        this.particleEngine.resetTargetColor();
      } else {
        // Nas bancadas utilitárias, o foco é 100% no documento e na clareza visual:
        // Pausa as partículas e limpa a tela para manter o canvas nítido e 0% CPU
        this.particleEngine.resetTargetColor();
        this.particleEngine.pause();
      }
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
  app.init();
});

