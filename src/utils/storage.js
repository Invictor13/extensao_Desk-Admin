/**
 * Desk-Admin - Storage Utility
 * Abstração para chrome.storage.local com fallback para localStorage
 * em ambientes onde chrome.storage não estiver disponível (ex: testes locais).
 * 
 * Processamento 100% Client-Side.
 */

export const storage = {
  /**
   * Obtém um ou múltiplos valores do storage
   * @param {string|string[]|Object} keys
   * @returns {Promise<Object>}
   */
  async get(keys) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      return new Promise((resolve) => {
        chrome.storage.local.get(keys, (result) => {
          resolve(result || {});
        });
      });
    }

    // Fallback: localStorage
    const result = {};
    const keyList = Array.isArray(keys) ? keys : (typeof keys === 'string' ? [keys] : Object.keys(keys));
    for (const key of keyList) {
      try {
        const item = localStorage.getItem(`deskadmin_${key}`);
        if (item !== null) {
          result[key] = JSON.parse(item);
        } else if (typeof keys === 'object' && !Array.isArray(keys) && key in keys) {
          result[key] = keys[key];
        }
      } catch (e) {
        console.warn(`Erro ao ler ${key} do localStorage:`, e);
      }
    }
    return result;
  },

  /**
   * Grava dados no storage local
   * @param {Object} items Chave-valor a gravar
   * @returns {Promise<void>}
   */
  async set(items) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      return new Promise((resolve) => {
        chrome.storage.local.set(items, () => {
          resolve();
        });
      });
    }

    // Fallback: localStorage
    for (const [key, value] of Object.entries(items)) {
      try {
        localStorage.setItem(`deskadmin_${key}`, JSON.stringify(value));
      } catch (e) {
        console.warn(`Erro ao salvar ${key} no localStorage:`, e);
      }
    }
  },

  /**
   * Remove uma ou mais chaves do storage
   * @param {string|string[]} keys
   * @returns {Promise<void>}
   */
  async remove(keys) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      return new Promise((resolve) => {
        chrome.storage.local.remove(keys, () => {
          resolve();
        });
      });
    }

    const keyList = Array.isArray(keys) ? keys : [keys];
    for (const key of keyList) {
      localStorage.removeItem(`deskadmin_${key}`);
    }
  },

  /**
   * Limpa todo o storage da extensão
   * @returns {Promise<void>}
   */
  async clear() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      return new Promise((resolve) => {
        chrome.storage.local.clear(() => {
          resolve();
        });
      });
    }

    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('deskadmin_')) {
        keysToRemove.push(key);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  }
};

