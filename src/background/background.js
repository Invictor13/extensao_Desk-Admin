/**
 * Desk-Admin - Service Worker (Background)
 * Manifest V3 - Processamento 100% Client-Side
 * Diretrizes: Codium (Engenharia) & Lex (Compliance)
 */

chrome.runtime.onInstalled.addListener(() => {
  // Configura abertura direta do Side Panel ao clicar no ícone de ação da extensão
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((err) => console.error('[Desk-Admin] Erro ao configurar painel lateral:', err));
  }

  // Inicializa estrutura de storage local caso não exista
  if (chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['deskadmin_session'], (result) => {
      if (!result.deskadmin_session) {
        chrome.storage.local.set({
          deskadmin_session: {
            initializedAt: Date.now(),
            version: '0.1.0'
          }
        });
      }
    });
  }
});
