/**
 * Desk-Admin - PDF Workbench Page Actions Manager (CODIUM & VISIO)
 * Gerencia o estado operacional da mesa de páginas:
 *  - Seleção individual, intervalo (Shift), selecionar todas, inverter e desmarcar.
 *  - Rotação (+90° / -90°) individual e em lote sobre selecionadas.
 *  - Exclusão individual e em lote (impedindo exclusão de 100% das páginas).
 *  - Reordenação por arrastar e soltar (Drag & Drop) e movimentação por passo.
 *  - Restauração do estado original sem recarregar o arquivo.
 */

export class PdfPagePlanState {
  constructor() {
    this.originalMeta = [];
    this.items = [];
    this.lastSelectedIndex = null;
  }

  /**
   * Inicializa a mesa de páginas com os metadados inspecionados do documento
   * @param {Array<Object>} pagesMeta Metadados retornados por inspectPdfFidelity().pagesMeta
   */
  initialize(pagesMeta = []) {
    this.originalMeta = pagesMeta.map((meta) => ({ ...meta }));
    this.reset();
  }

  /**
   * Restaura a ordem original, todas as páginas e zera as rotações adicionais
   */
  reset() {
    this.items = this.originalMeta.map((meta, idx) => ({
      id: meta.id || `page_item_${meta.originalIndex}_${idx}`,
      docId: meta.docId || 'main',
      docName: meta.docName || '',
      originalIndex: meta.originalIndex,
      originalPageNumber: meta.pageNumber || meta.originalPageNumber,
      width: meta.width,
      height: meta.height,
      effectiveWidth: meta.effectiveWidth,
      effectiveHeight: meta.effectiveHeight,
      intrinsicRotation: meta.intrinsicRotation ?? (meta.rotation || 0),
      rotationDelta: 0,
      aspectRatio: meta.aspectRatio || 1 / 1.414,
      orientation: meta.orientation || 'portrait',
      selected: false
    }));
    this.lastSelectedIndex = null;
  }

  /**
   * Limpa todos os itens da mesa
   */
  clear() {
    this.originalMeta = [];
    this.items = [];
    this.lastSelectedIndex = null;
  }

  /**
   * Retorna a lista atual de itens na mesa
   */
  getItems() {
    return this.items;
  }

  /**
   * Retorna o plano de exportação pronto para exportStructuralPdf / processAndExportPdf
   * @returns {Array<{ id: string, docId: string, docName: string, originalIndex: number, rotationDelta: number }>}
   */
  getExportPlan() {
    return this.items.map((item) => ({
      id: item.id,
      docId: item.docId || 'main',
      docName: item.docName || '',
      originalIndex: item.originalIndex,
      originalPageNumber: item.originalPageNumber,
      rotationDelta: (((item.rotationDelta || 0) % 360) + 360) % 360
    }));
  }

  /**
   * Retorna os itens atualmente selecionados
   * @returns {Array<Object>}
   */
  getSelectedItems() {
    return this.items.filter((item) => item.selected);
  }

  /**
   * Retorna o plano de exportação exclusivamente para as páginas selecionadas
   * @returns {Array<{ id: string, docId: string, docName: string, originalIndex: number, originalPageNumber: number, rotationDelta: number }>}
   */
  getSelectedExportPlan() {
    return this.getSelectedItems().map((item) => ({
      id: item.id,
      docId: item.docId || 'main',
      docName: item.docName || '',
      originalIndex: item.originalIndex,
      originalPageNumber: item.originalPageNumber,
      rotationDelta: (((item.rotationDelta || 0) % 360) + 360) % 360
    }));
  }

  /**
   * Inverte a ordem de todas as páginas ativas na mesa (para scans digitalizados de trás para frente)
   * @returns {boolean}
   */
  reverseOrder() {
    if (this.items.length <= 1) return false;
    this.items.reverse();
    this.lastSelectedIndex = null;
    return true;
  }

  /**
   * Anexa novas páginas à mesa a partir de outro documento (Merge contínuo)
   * @param {Array<Object>} pagesMeta Metadados inspecionados das páginas
   * @param {string} [docId='main'] Identificador do documento de origem
   * @param {string} [docName=''] Nome do arquivo de origem
   * @returns {Array<Object>} Novos itens adicionados
   */
  addPages(pagesMeta = [], docId = 'main', docName = '') {
    const startIdx = this.items.length;
    const newItems = pagesMeta.map((meta, idx) => {
      const globalPos = startIdx + idx;
      return {
        id: `page_${docId}_${meta.originalIndex}_${Date.now()}_${globalPos}`,
        docId: docId,
        docName: docName,
        originalIndex: meta.originalIndex,
        originalPageNumber: meta.pageNumber,
        width: meta.width,
        height: meta.height,
        effectiveWidth: meta.effectiveWidth,
        effectiveHeight: meta.effectiveHeight,
        intrinsicRotation: meta.rotation || 0,
        rotationDelta: 0,
        aspectRatio:
          meta.aspectRatio ||
          (meta.effectiveWidth && meta.effectiveHeight
            ? meta.effectiveWidth / meta.effectiveHeight
            : 1 / 1.414),
        orientation:
          meta.orientation ||
          (meta.effectiveWidth > meta.effectiveHeight ? 'landscape' : 'portrait'),
        selected: false
      };
    });

    this.items.push(...newItems);
    this.originalMeta.push(...newItems.map((it) => ({ ...it })));
    return newItems;
  }

  /**
   * Verifica se há páginas provenientes de múltiplos documentos (indica necessidade de merge)
   * @returns {boolean}
   */
  hasMultipleSourceDocs() {
    const docIds = new Set(this.items.map((it) => it.docId || 'main'));
    return docIds.size > 1;
  }

  /**
   * Indica se o documento sofreu alguma modificação estrutural (exclusão, rotação ou reordenação)
   */
  hasStructuralChanges() {
    if (this.items.length !== this.originalMeta.length) return true;
    return this.items.some(
      (item, index) => item.originalIndex !== index || (item.rotationDelta % 360) !== 0
    );
  }

  /**
   * Retorna a quantidade de páginas selecionadas
   */
  getSelectedCount() {
    return this.items.reduce((acc, item) => acc + (item.selected ? 1 : 0), 0);
  }

  /**
   * Alterna seleção de uma página (com suporte a Shift+Click para intervalo)
   * @param {string} pageId
   * @param {boolean} [forceState]
   * @param {boolean} [shiftKey=false]
   */
  toggleSelectPage(pageId, forceState = undefined, shiftKey = false) {
    const idx = this.items.findIndex((item) => item.id === pageId);
    if (idx === -1) return;

    const targetState =
      typeof forceState === 'boolean' ? forceState : !this.items[idx].selected;

    if (shiftKey && this.lastSelectedIndex !== null && this.lastSelectedIndex !== idx) {
      const start = Math.min(this.lastSelectedIndex, idx);
      const end = Math.max(this.lastSelectedIndex, idx);
      for (let i = start; i <= end; i++) {
        if (this.items[i]) {
          this.items[i].selected = targetState;
        }
      }
    } else {
      this.items[idx].selected = targetState;
    }

    this.lastSelectedIndex = idx;
  }

  /**
   * Seleciona todas as páginas ativas na mesa
   */
  selectAll() {
    for (const item of this.items) {
      item.selected = true;
    }
  }

  /**
   * Desmarca todas as páginas
   */
  deselectAll() {
    for (const item of this.items) {
      item.selected = false;
    }
    this.lastSelectedIndex = null;
  }

  /**
   * Inverte a seleção atual
   */
  invertSelection() {
    for (const item of this.items) {
      item.selected = !item.selected;
    }
  }

  /**
   * Gira uma página específica em múltiplos de 90°
   * @param {string} pageId
   * @param {number} deltaDegrees (+90 ou -90)
   * @returns {Object|null} Item atualizado
   */
  rotatePage(pageId, deltaDegrees) {
    const item = this.items.find((p) => p.id === pageId);
    if (!item) return null;
    item.rotationDelta = (((item.rotationDelta + deltaDegrees) % 360) + 360) % 360;
    return item;
  }

  /**
   * Gira todas as páginas selecionadas (ou todas se nenhuma estiver selecionada e fallbackAll=true)
   * @param {number} deltaDegrees (+90 ou -90)
   * @returns {Array<Object>} Itens rotacionados
   */
  rotateSelected(deltaDegrees) {
    const selected = this.items.filter((p) => p.selected);
    for (const item of selected) {
      item.rotationDelta = (((item.rotationDelta + deltaDegrees) % 360) + 360) % 360;
    }
    return selected;
  }

  /**
   * Exclui uma página individual pelo ID, impedindo que o documento fique com 0 páginas
   * @param {string} pageId
   * @returns {{ removed: Object|null, blockedLastPage: boolean }}
   */
  deletePage(pageId) {
    if (this.items.length <= 1) {
      return { removed: null, blockedLastPage: true };
    }
    const idx = this.items.findIndex((p) => p.id === pageId);
    if (idx === -1) {
      return { removed: null, blockedLastPage: false };
    }
    const [removed] = this.items.splice(idx, 1);
    this.lastSelectedIndex = null;
    return { removed, blockedLastPage: false };
  }

  /**
   * Exclui todas as páginas selecionadas, preservando ao menos 1 página no documento
   * @returns {{ removedItems: Array<Object>, blockedAllPages: boolean }}
   */
  deleteSelected() {
    const selectedCount = this.getSelectedCount();
    if (selectedCount === 0) {
      return { removedItems: [], blockedAllPages: false };
    }
    if (selectedCount >= this.items.length) {
      return { removedItems: [], blockedAllPages: true };
    }

    const removedItems = [];
    const remaining = [];
    for (const item of this.items) {
      if (item.selected) {
        removedItems.push(item);
      } else {
        remaining.push(item);
      }
    }
    this.items = remaining;
    this.lastSelectedIndex = null;
    return { removedItems, blockedAllPages: false };
  }

  /**
   * Reordena uma página da posição `fromIndex` para `toIndex`
   * @param {number} fromIndex
   * @param {number} toIndex
   * @returns {boolean} True se a ordem foi alterada
   */
  reorderPage(fromIndex, toIndex) {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= this.items.length ||
      toIndex >= this.items.length
    ) {
      return false;
    }

    const [moved] = this.items.splice(fromIndex, 1);
    this.items.splice(toIndex, 0, moved);
    this.lastSelectedIndex = toIndex;
    return true;
  }
}

