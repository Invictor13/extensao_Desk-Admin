/**
 * Desk-Admin - Service Worker (Background)
 * Manifest V3 - Processamento 100% Client-Side
 * Diretrizes: Codium (Engenharia) & Lex (Compliance)
 */

function openWorkbenchTab() {
  const url = chrome.runtime.getURL('src/sidepanel/sidepanel.html?mode=tab');
  chrome.tabs.create({ url });
}

chrome.action.onClicked.addListener(() => {
  openWorkbenchTab();
});

chrome.runtime.onInstalled.addListener(() => {
  // Inicializa estrutura de storage local caso não exista
  if (chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['deskadmin_session'], (result) => {
      if (!result.deskadmin_session) {
        chrome.storage.local.set({
          deskadmin_session: {
            initializedAt: Date.now(),
            version: '1.0.0'
          }
        });
      }
    });
  }
});
