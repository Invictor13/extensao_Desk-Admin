import { getSavedLang, saveLang, applyTranslations } from '../utils/i18n.js';

/** Presentation enhancements. File processing remains in the module controllers. */
export function initStudio(app) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const onboarding = document.getElementById('theme-onboarding');
  const choices = [...document.querySelectorAll('[data-theme-choice]')];
  const startButton = document.getElementById('btn-theme-onboarding-start');
  const theme = document.createElement('button');
  theme.type = 'button';
  theme.className = 'studio-theme-toggle';
  theme.textContent = '◐';
  theme.setAttribute('aria-label', 'Alternar entre tema claro e escuro');

  let savedTheme = null;
  try {
    const storedTheme = localStorage.getItem('deskadmin-theme');
    if (storedTheme === 'light' || storedTheme === 'dark') savedTheme = storedTheme;
  } catch { /* Theme selection still works for this session. */ }

  let selectedTheme = savedTheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const applyTheme = themeName => {
    const dark = themeName === 'dark';
    document.body.dataset.studioTheme = dark ? 'dark' : 'light';
    theme.setAttribute('aria-pressed', String(dark));
  };
  const refreshThemeChoice = () => {
    for (const choice of choices) {
      const selected = choice.dataset.themeChoice === selectedTheme;
      choice.setAttribute('aria-pressed', String(selected));
    }
    if (startButton) {
      startButton.textContent = selectedTheme === 'dark' ? 'Começar no modo escuro' : 'Começar no modo claro';
    }
  };

  applyTheme(selectedTheme);
  refreshThemeChoice();
  if (onboarding) onboarding.hidden = savedTheme !== null;

  const syncMotion = () => {
    document.body.toggleAttribute('data-page-hidden', document.hidden);
    if (document.hidden || reduced.matches || (onboarding && !onboarding.hidden)) app.particleEngine?.pause();
    else app.particleEngine?.resume();
  };
  document.addEventListener('visibilitychange', syncMotion);
  reduced.addEventListener('change', syncMotion);
  new MutationObserver(syncMotion).observe(document.body, { attributes: true, attributeFilter: ['data-active-mode'] });
  syncMotion();

  choices.forEach(choice => {
    choice.addEventListener('click', () => {
      selectedTheme = choice.dataset.themeChoice;
      applyTheme(selectedTheme);
      refreshThemeChoice();
    });
  });

  onboarding?.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const focusable = [...onboarding.querySelectorAll('button:not(:disabled)')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  if (onboarding && !onboarding.hidden) {
    choices.find(choice => choice.dataset.themeChoice === selectedTheme)?.focus();
  }

  startButton?.addEventListener('click', () => {
    try { localStorage.setItem('deskadmin-theme', selectedTheme); } catch { /* Theme applies for this session. */ }
    if (onboarding) onboarding.hidden = true;
    syncMotion();
    document.querySelector('.desk-heading')?.focus({ preventScroll: true });
  });

  theme.addEventListener('click', () => {
    selectedTheme = selectedTheme === 'dark' ? 'light' : 'dark';
    applyTheme(selectedTheme);
    try { localStorage.setItem('deskadmin-theme', selectedTheme); } catch { /* Theme works without persistence. */ }
  });
  document.querySelector('.header-actions-right')?.prepend(theme);

  const langSelect = document.getElementById('lang-selector');
  const initialLang = getSavedLang();
  if (langSelect) {
    langSelect.value = initialLang;
    langSelect.addEventListener('change', (e) => {
      const nextLang = e.target.value;
      saveLang(nextLang);
      applyTranslations(nextLang);
    });
  }
  applyTranslations(initialLang);

  // Pointer and keyboard focus both trigger the same buoyancy bubble trail.
  for (const card of document.querySelectorAll('[data-desk-card]')) {
    const activate = () => {
      const rect = card.getBoundingClientRect();
      const canvasRect = document.getElementById('desk-particles-canvas')?.getBoundingClientRect();
      if (!canvasRect) return;
      app.particleEngine?.setFocusPoint(
        rect.left + rect.width / 2 - canvasRect.left,
        rect.top + rect.height / 2 - canvasRect.top,
        card.dataset.deskCard,
        rect.width,
        rect.height
      );
    };
    const reset = () => {
      if (card.matches(':hover,:focus-within')) return;
      app.particleEngine?.clearFocus();
    };
    card.addEventListener('pointerenter', activate);
    card.addEventListener('pointerleave', reset);
    card.addEventListener('focusin', activate);
    card.addEventListener('focusout', reset);
  }

  for (const zone of document.querySelectorAll('.dropzone-box')) {
    const emitZoneBubbles = () => {
      const rect = zone.getBoundingClientRect();
      const canvasRect = document.getElementById('desk-particles-canvas')?.getBoundingClientRect();
      if (!canvasRect) return;
      app.particleEngine?.setFocusPoint(
        rect.left + rect.width / 2 - canvasRect.left,
        rect.top + rect.height / 2 - canvasRect.top,
        `dropzone-${zone.id}`,
        rect.width,
        rect.height
      );
    };
    const clearZoneBubbles = () => {
      if (zone.matches(':hover,:focus-within,[data-drag-active]')) return;
      app.particleEngine?.clearFocus();
    };
    zone.addEventListener('pointerenter', emitZoneBubbles);
    zone.addEventListener('pointerleave', clearZoneBubbles);
    zone.addEventListener('focusin', emitZoneBubbles);
    zone.addEventListener('focusout', clearZoneBubbles);
    zone.addEventListener('dragenter', () => {
      zone.toggleAttribute('data-drag-active', true);
      emitZoneBubbles();
    });
    zone.addEventListener('dragleave', event => {
      if (!zone.contains(event.relatedTarget)) zone.removeAttribute('data-drag-active');
    });
    zone.addEventListener('drop', () => {
      zone.removeAttribute('data-drag-active');
      const rect = zone.getBoundingClientRect();
      const canvasRect = document.getElementById('desk-particles-canvas')?.getBoundingClientRect();
      if (canvasRect) app.particleEngine?.emitImportBubbles(rect.left + rect.width / 2 - canvasRect.left, rect.top + rect.height / 2 - canvasRect.top);
    });
  }
  document.addEventListener('change', event => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'file' || !input.files?.length) return;
    const zone = input.closest('.dropzone-box') || input.closest('[data-mode-panel]')?.querySelector('.dropzone-box');
    const rect = (zone || input).getBoundingClientRect();
    const canvasRect = document.getElementById('desk-particles-canvas')?.getBoundingClientRect();
    if (canvasRect) app.particleEngine?.emitImportBubbles(rect.left + rect.width / 2 - canvasRect.left, rect.top + rect.height / 2 - canvasRect.top);
  });
  const desk = document.querySelector('[data-mode-panel="desk"]');
  desk?.addEventListener('dragenter', event => {
    if (event.dataTransfer?.types.includes('Files')) desk.setAttribute('data-drop-active', 'true');
  });
  desk?.addEventListener('dragover', event => {
    if (event.dataTransfer.types.includes('Files')) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      desk.setAttribute('data-drop-active', 'true');
    }
  });
  desk?.addEventListener('dragleave', event => {
    if (!desk.contains(event.relatedTarget)) desk.removeAttribute('data-drop-active');
  });
  desk?.addEventListener('drop', async event => {
    event.preventDefault();
    desk.removeAttribute('data-drop-active');
    const file = event.dataTransfer.files[0];
    if (!file) return;
    const extension = file.name.split('.').pop().toLowerCase();
    if (event.dataTransfer.files.length > 1) {
      app.showToast('Importe um arquivo por vez na mesa.'); return;
    }
    if (extension === 'pdf') { app.switchMode('pdf'); await app.pdfController.loadPdfFile(file); }
    else if (/^(image|video|audio)\//.test(file.type)) { app.switchMode('compressor'); await app.compressorController.loadFile(file); }
    else app.showToast('Formato não reconhecido. Escolha uma ferramenta para ver os formatos aceitos.');
  });
}
