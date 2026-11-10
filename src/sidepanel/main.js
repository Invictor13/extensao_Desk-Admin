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
import { TextLgpdController } from './modules/text-lgpd/text-controller.js';
import { ImageToolsController } from './modules/images/image-controller.js';

const MODES = ['pdf', 'converter', 'text', 'images'];

class DeskAdminOrchestrator {
  constructor() {
    this.activeMode = 'pdf';
    this.toastTimer = null;

    this.el = {
      modeTabs: document.querySelectorAll('[data-mode-tab]'),
      modePanels: document.querySelectorAll('[data-mode-panel]'),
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

    this.textController = new TextLgpdController({
      showToast: showToastBound,
      onRequestModeSwitch: (mode) => this.switchMode(mode)
    });

    this.imageController = new ImageToolsController({
      showToast: showToastBound
    });
  }

  async init() {
    this._bindNavigation();
    // Inicia sempre no Modo PDF por padrão (exceto se o Popup acabou de enviar texto)
    this.switchMode('pdf');
    await this.textController.checkPendingImports();
  }

  _bindNavigation() {
    this.el.modeTabs.forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const targetMode = tabBtn.getAttribute('data-mode-tab');
        if (targetMode && MODES.includes(targetMode)) {
          this.switchMode(targetMode);
        }
      });
    });

    this.el.btnToastClose?.addEventListener('click', () => this.hideToast());
  }

  /**
   * Alterna de forma imediata e previsível entre os 4 modos da bancada
   * @param {'pdf'|'converter'|'text'|'images'} mode
   */
  switchMode(mode) {
    if (!MODES.includes(mode)) return;
    this.activeMode = mode;

    this.el.modeTabs.forEach((btn) => {
      const isMatch = btn.getAttribute('data-mode-tab') === mode;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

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

