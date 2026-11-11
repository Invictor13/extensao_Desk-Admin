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

const MODES = ['desk', 'pdf', 'converter', 'compressor', 'text'];

class DeskAdminOrchestrator {
  constructor() {
    this.activeMode = 'desk';
    this.toastTimer = null;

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
    // Botões da Mesa de Trabalho com Transição Cinemática (PR19 - VISIO & CODIUM)
    this.el.deskCards.forEach((card) => {
      card.addEventListener('click', () => {
        const targetMode = card.getAttribute('data-desk-card');
        if (targetMode && MODES.includes(targetMode)) {
          card.classList.add('is-launching');
          setTimeout(() => {
            this.switchMode(targetMode);
            card.classList.remove('is-launching');
          }, 280);
        }
      });
    });

    // Botões de retorno à Mesa
    this.el.backToDeskBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.switchMode('desk');
      });
    });

    // Modal Sobre o Desenvolvedor (PR20 - Victor Ladislau Viana)
    const modalAbout = document.getElementById('developer-about-modal');
    const btnOpenAbout = document.getElementById('btn-open-about');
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

    btnOpenAbout?.addEventListener('click', openAbout);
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
   * Alterna de forma imediata e previsível entre a Mesa e os modos da bancada
   * @param {'desk'|'pdf'|'converter'|'compressor'|'text'} mode
   */
  switchMode(mode) {
    if (!MODES.includes(mode)) return;
    this.activeMode = mode;

    this.el.modePanels.forEach((panel) => {
      const isMatch = panel.getAttribute('data-mode-panel') === mode;
      panel.hidden = !isMatch;
      panel.classList.toggle('active', isMatch);
    });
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

