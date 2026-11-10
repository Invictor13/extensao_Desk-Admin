import { storage } from '../utils/storage.js';

document.addEventListener('DOMContentLoaded', async () => {
  const btnOpenSidePanel = document.getElementById('btn-open-sidepanel');
  const btnSendToSidePanel = document.getElementById('btn-send-to-sidepanel');
  const quickNote = document.getElementById('quick-note');
  const saveIndicator = document.getElementById('save-indicator');

  // Carregar rascunho salvo anteriormente
  try {
    const data = await storage.get(['popup_scratchpad']);
    if (data.popup_scratchpad) {
      quickNote.value = data.popup_scratchpad;
    }
  } catch (err) {
    console.error('Erro ao ler storage no popup:', err);
  }

  // Autosave do rascunho com debounce
  let debounceTimer;
  quickNote.addEventListener('input', () => {
    saveIndicator.textContent = 'Salvando...';
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {
      await storage.set({ popup_scratchpad: quickNote.value });
      saveIndicator.textContent = 'Salvo localmente';
    }, 400);
  });

  // Abertura do painel lateral
  async function openSidePanel() {
    try {
      if (chrome.sidePanel && chrome.sidePanel.open) {
        const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (currentTab && currentTab.windowId) {
          await chrome.sidePanel.open({ windowId: currentTab.windowId });
          window.close(); // Fecha o popup após abrir o painel lateral
          return;
        }
      }

      // Fallback via runtime message para o background
      chrome.runtime.sendMessage({ action: 'OPEN_SIDE_PANEL' }, () => {
        window.close();
      });
    } catch (err) {
      console.error('Falha ao abrir painel lateral:', err);
    }
  }

  btnOpenSidePanel.addEventListener('click', openSidePanel);

  // Levar conteúdo do rascunho diretamente para o painel lateral
  btnSendToSidePanel.addEventListener('click', async () => {
    const text = quickNote.value.trim();
    if (text) {
      await storage.set({ sidepanel_pending_import: { text, timestamp: Date.now() } });
    }
    await openSidePanel();
  });
});

