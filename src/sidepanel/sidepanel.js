/**
 * Desk-Admin - Sidepanel Controller
 * Visualizador e manipulador de documentos 100% Client-Side.
 */

import { storage } from '../utils/storage.js';
import { formatBytes, countTextStats, getDocumentCategory } from '../utils/formatters.js';
import { redactSensitiveData, findAndReplace } from '../utils/redactor.js';
import { 
  readFileAsText, 
  readFileAsDataURL, 
  triggerFileDownload, 
  copyToClipboard, 
  parseCSV, 
  processImageCanvas 
} from '../utils/file-handlers.js';

// Estado global da sessão do painel lateral
const state = {
  documents: [], // Array de documentos abertos
  activeDocId: null,
  csvMode: 'text' // 'text' ou 'table'
};

// Elementos da UI
const elements = {
  dropzone: document.getElementById('dropzone'),
  fileInput: document.getElementById('file-input'),
  btnBrowse: document.getElementById('btn-browse'),
  btnLoadSample: document.getElementById('btn-load-sample'),
  btnNewScratch: document.getElementById('btn-new-scratch'),
  
  docTabsBar: document.getElementById('doc-tabs-bar'),
  tabsContainer: document.getElementById('tabs-container'),
  
  toastBanner: document.getElementById('toast-banner'),
  toastMessage: document.getElementById('toast-message'),
  btnToastClose: document.getElementById('btn-toast-close'),
  
  emptyState: document.getElementById('empty-state'),
  activeDocContainer: document.getElementById('active-doc-container'),
  
  docTypeBadge: document.getElementById('doc-type-badge'),
  docNameInput: document.getElementById('doc-name-input'),
  statSize: document.getElementById('stat-size'),
  statDetails: document.getElementById('stat-details'),
  
  btnCopyContent: document.getElementById('btn-copy-content'),
  btnDownloadDoc: document.getElementById('btn-download-doc'),
  btnCloseDoc: document.getElementById('btn-close-doc'),
  
  // Toolbars
  toolbarText: document.getElementById('toolbar-text'),
  toolbarImage: document.getElementById('toolbar-image'),
  toolbarPdf: document.getElementById('toolbar-pdf'),
  
  // LGPD & Ferramentas de Texto
  btnAnonymizeLgpd: document.getElementById('btn-anonymize-lgpd'),
  chkCpf: document.getElementById('chk-cpf'),
  chkCnpj: document.getElementById('chk-cnpj'),
  chkEmail: document.getElementById('chk-email'),
  chkPhone: document.getElementById('chk-phone'),
  btnCaseUpper: document.getElementById('btn-case-upper'),
  btnCaseLower: document.getElementById('btn-case-lower'),
  btnCaseTitle: document.getElementById('btn-case-title'),
  btnCleanSpaces: document.getElementById('btn-clean-spaces'),
  findInput: document.getElementById('find-input'),
  replaceInput: document.getElementById('replace-input'),
  btnReplaceAll: document.getElementById('btn-replace-all'),
  chkRegex: document.getElementById('chk-regex'),
  
  // CSV & JSON
  csvControls: document.getElementById('csv-controls'),
  btnToggleCsvView: document.getElementById('btn-toggle-csv-view'),
  jsonControls: document.getElementById('json-controls'),
  btnFormatJson: document.getElementById('btn-format-json'),
  btnMinifyJson: document.getElementById('btn-minify-json'),
  
  // Imagem
  btnRotateLeft: document.getElementById('btn-rotate-left'),
  btnRotateRight: document.getElementById('btn-rotate-right'),
  btnFilterGrayscale: document.getElementById('btn-filter-grayscale'),
  btnFilterInvert: document.getElementById('btn-filter-invert'),
  btnResetImage: document.getElementById('btn-reset-image'),
  
  // Viewers
  viewerTextContainer: document.getElementById('viewer-text-container'),
  textEditor: document.getElementById('text-editor'),
  viewerCsvContainer: document.getElementById('viewer-csv-container'),
  csvTableTarget: document.getElementById('csv-table-target'),
  viewerImageContainer: document.getElementById('viewer-image-container'),
  imagePreview: document.getElementById('image-preview'),
  viewerPdfContainer: document.getElementById('viewer-pdf-container'),
  pdfFrame: document.getElementById('pdf-frame'),
  
  // Notas e Rodapé
  docNotesInput: document.getElementById('doc-notes-input'),
  footerDocCount: document.getElementById('footer-doc-count')
};

/**
 * Inicialização
 */
document.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  await checkPendingImports();
});

/**
 * Registra todos os manipuladores de evento
 */
function setupEventListeners() {
  // Dropzone e Navegação de Arquivos
  elements.btnBrowse.addEventListener('click', () => elements.fileInput.click());
  elements.fileInput.addEventListener('change', handleFileInput);
  
  elements.dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    elements.dropzone.classList.add('dragover');
  });
  elements.dropzone.addEventListener('dragleave', () => {
    elements.dropzone.classList.remove('dragover');
  });
  elements.dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    elements.dropzone.classList.remove('dragover');
    if (e.dataTransfer && e.dataTransfer.files) {
      loadFiles(Array.from(e.dataTransfer.files));
    }
  });

  // Ações de criação rápida
  elements.btnLoadSample.addEventListener('click', loadSampleDocument);
  elements.btnNewScratch.addEventListener('click', createScratchDocument);

  // Ações de topo do documento ativo
  elements.btnCopyContent.addEventListener('click', handleCopyActiveContent);
  elements.btnDownloadDoc.addEventListener('click', handleDownloadActiveDoc);
  elements.btnCloseDoc.addEventListener('click', () => closeDocument(state.activeDocId));
  elements.btnToastClose.addEventListener('click', hideToast);

  elements.docNameInput.addEventListener('change', () => {
    const doc = getActiveDoc();
    if (doc) {
      doc.name = elements.docNameInput.value.trim() || doc.name;
      renderTabs();
    }
  });

  // Editor de Texto
  elements.textEditor.addEventListener('input', () => {
    const doc = getActiveDoc();
    if (doc && (doc.category === 'text' || doc.category === 'csv' || doc.category === 'json')) {
      doc.textContent = elements.textEditor.value;
      doc.size = new Blob([doc.textContent]).size;
      updateStats();
    }
  });

  // Ferramentas de Texto & LGPD
  elements.btnAnonymizeLgpd.addEventListener('click', handleAnonymizeLgpd);
  elements.btnCaseUpper.addEventListener('click', () => transformText((t) => t.toUpperCase()));
  elements.btnCaseLower.addEventListener('click', () => transformText((t) => t.toLowerCase()));
  elements.btnCaseTitle.addEventListener('click', () => transformText(toTitleCase));
  elements.btnCleanSpaces.addEventListener('click', handleCleanSpaces);
  elements.btnReplaceAll.addEventListener('click', handleFindAndReplace);

  // CSV & JSON
  elements.btnToggleCsvView.addEventListener('click', toggleCsvMode);
  elements.btnFormatJson.addEventListener('click', handleFormatJson);
  elements.btnMinifyJson.addEventListener('click', handleMinifyJson);

  // Ferramentas de Imagem
  elements.btnRotateLeft.addEventListener('click', () => rotateImage(-90));
  elements.btnRotateRight.addEventListener('click', () => rotateImage(90));
  elements.btnFilterGrayscale.addEventListener('click', () => toggleImageFilter('grayscale'));
  elements.btnFilterInvert.addEventListener('click', () => toggleImageFilter('invert'));
  elements.btnResetImage.addEventListener('click', resetImageAdjustments);

  // Notas do Documento
  elements.docNotesInput.addEventListener('input', handleNotesInput);
}

/**
 * Verifica se há conteúdo pendente vindo do Popup ou clipboard
 */
async function checkPendingImports() {
  try {
    const data = await storage.get(['sidepanel_pending_import']);
    if (data.sidepanel_pending_import && data.sidepanel_pending_import.text) {
      const pendingText = data.sidepanel_pending_import.text;
      await storage.remove(['sidepanel_pending_import']);
      createDocumentFromText('Rascunho_Importado.txt', pendingText);
      showToast('Texto importado do rascunho com sucesso!');
    }
  } catch (err) {
    console.error('Erro ao verificar imports pendentes:', err);
  }
}

/**
 * Manipula seleção de arquivos via input
 */
function handleFileInput(e) {
  if (e.target.files && e.target.files.length) {
    loadFiles(Array.from(e.target.files));
    elements.fileInput.value = ''; // reseta para permitir recarregar mesmo arquivo
  }
}

/**
 * Carrega lista de arquivos para a sessão
 */
async function loadFiles(fileList) {
  for (const file of fileList) {
    const category = getDocumentCategory(file.name, file.type);
    const docId = 'doc_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);

    const doc = {
      id: docId,
      name: file.name,
      size: file.size,
      mimeType: file.type || 'application/octet-stream',
      category: category,
      notes: ''
    };

    try {
      if (category === 'text' || category === 'csv' || category === 'json') {
        doc.textContent = await readFileAsText(file);
      } else if (category === 'image') {
        doc.originalDataUrl = await readFileAsDataURL(file);
        doc.currentDataUrl = doc.originalDataUrl;
        doc.rotation = 0;
        doc.filters = { grayscale: false, invert: false };
      } else if (category === 'pdf') {
        doc.pdfBlobUrl = URL.createObjectURL(file);
        doc.pdfBlob = file;
      }
      state.documents.push(doc);
    } catch (err) {
      console.error(`Erro ao carregar ${file.name}:`, err);
      showToast(`Erro ao carregar ${file.name}: ${err.message}`);
    }
  }

  if (state.documents.length) {
    setActiveDocument(state.documents[state.documents.length - 1].id);
    renderTabs();
    updateFooter();
  }
}

/**
 * Carrega documento de exemplo administrativo de RH (simulação real com dados fictícios para teste LGPD)
 */
function loadSampleDocument() {
  const sampleContent = 
`RELATÓRIO DE TRIAGEM ADMISSIONAL - DEPARTAMENTO PESSOAL
Data: 09/11/2026 | Unidade: Matriz São Paulo / SP
CNPJ da Empresa: 12.345.678/0001-90

CANDIDATOS SELECIONADOS PARA ADMISSÃO:

1. Ana Carolina Silveira
   - Cargo: Analista Administrativo Pleno
   - CPF: 321.654.987-00
   - RG: 24.587.123-X
   - E-mail: ana.silveira@corporativo-exemplo.com.br
   - Contato Telefônico: (11) 98765-4321
   - Endereço: Av. Paulista, 1000 - Apto 42, Bela Vista - SP

2. Marcos Vinicius de Oliveira
   - Cargo: Coordenador de Logística
   - CPF: 456.789.012-34
   - RG: 18.992.341-2
   - E-mail: m.oliveira.log@provedor-teste.com
   - Contato Telefônico: (19) 99123-8877
   - Observações: Documentação validada e pendente de assinatura digital do contrato de trabalho.

3. Fornecedor de Benefícios (Saúde & Transporte):
   - Razão Social: Benefícios Corporativos Integrados Ltda.
   - CNPJ: 98.765.432/0001-11
   - Contato: suporte@beneficios-integrados.com.br / (11) 3211-9000

Despacho da Gerência:
Autorizada a formalização dos cadastros após aplicação dos devidos protocolos de anonimização LGPD antes de compartilhamento externo.`;

  createDocumentFromText('Relatorio_RH_Candidatos_Exemplo.txt', sampleContent);
  showToast('Documento de teste com dados LGPD carregado com sucesso!');
}

/**
 * Cria um novo documento de texto em branco
 */
function createScratchDocument() {
  createDocumentFromText('Novo_Documento.txt', '');
  showToast('Novo documento em branco criado.');
}

/**
 * Cria e adiciona um documento de texto ao estado
 */
function createDocumentFromText(name, content) {
  const docId = 'doc_' + Date.now();
  const category = getDocumentCategory(name, 'text/plain');
  const doc = {
    id: docId,
    name: name,
    size: new Blob([content]).size,
    mimeType: 'text/plain',
    category: category,
    textContent: content,
    notes: ''
  };
  state.documents.push(doc);
  setActiveDocument(docId);
  renderTabs();
  updateFooter();
}

/**
 * Define o documento ativo
 */
function setActiveDocument(docId) {
  state.activeDocId = docId;
  const doc = getActiveDoc();

  if (!doc) {
    elements.emptyState.style.display = 'block';
    elements.activeDocContainer.style.display = 'none';
    elements.docTabsBar.style.display = 'none';
    return;
  }

  elements.emptyState.style.display = 'none';
  elements.activeDocContainer.style.display = 'flex';
  elements.docTabsBar.style.display = 'block';

  // Configura cabeçalho do documento ativo
  elements.docNameInput.value = doc.name;
  elements.docTypeBadge.textContent = doc.category.toUpperCase();
  elements.docNotesInput.value = doc.notes || '';

  // Configura toolbars contextuais
  elements.toolbarText.style.display = (doc.category === 'text' || doc.category === 'csv' || doc.category === 'json') ? 'flex' : 'none';
  elements.csvControls.style.display = (doc.category === 'csv') ? 'flex' : 'none';
  elements.jsonControls.style.display = (doc.category === 'json') ? 'flex' : 'none';
  elements.toolbarImage.style.display = (doc.category === 'image') ? 'flex' : 'none';
  elements.toolbarPdf.style.display = (doc.category === 'pdf') ? 'flex' : 'none';

  // Oculta todos os viewers primeiro
  elements.viewerTextContainer.style.display = 'none';
  elements.viewerCsvContainer.style.display = 'none';
  elements.viewerImageContainer.style.display = 'none';
  elements.viewerPdfContainer.style.display = 'none';

  // Renderiza viewer apropriado
  if (doc.category === 'text' || doc.category === 'json' || (doc.category === 'csv' && state.csvMode === 'text')) {
    elements.viewerTextContainer.style.display = 'flex';
    elements.textEditor.value = doc.textContent || '';
  } else if (doc.category === 'csv' && state.csvMode === 'table') {
    elements.viewerCsvContainer.style.display = 'flex';
    renderCsvTable(doc.textContent || '');
  } else if (doc.category === 'image') {
    elements.viewerImageContainer.style.display = 'flex';
    elements.imagePreview.src = doc.currentDataUrl || doc.originalDataUrl;
  } else if (doc.category === 'pdf') {
    elements.viewerPdfContainer.style.display = 'flex';
    elements.pdfFrame.src = doc.pdfBlobUrl;
  }

  updateStats();
  renderTabs();
}

/**
 * Fecha documento
 */
function closeDocument(docId) {
  const index = state.documents.findIndex(d => d.id === docId);
  if (index === -1) return;

  const doc = state.documents[index];
  if (doc.pdfBlobUrl) {
    URL.revokeObjectURL(doc.pdfBlobUrl);
  }

  state.documents.splice(index, 1);

  if (state.activeDocId === docId) {
    if (state.documents.length) {
      const nextIndex = Math.max(0, index - 1);
      setActiveDocument(state.documents[nextIndex].id);
    } else {
      setActiveDocument(null);
    }
  }

  renderTabs();
  updateFooter();
}

/**
 * Retorna o objeto do documento ativo
 */
function getActiveDoc() {
  return state.documents.find(d => d.id === state.activeDocId);
}

/**
 * Renderiza as abas de documentos
 */
function renderTabs() {
  elements.tabsContainer.innerHTML = '';
  if (!state.documents.length) {
    elements.docTabsBar.style.display = 'none';
    return;
  }

  elements.docTabsBar.style.display = 'block';

  state.documents.forEach(doc => {
    const tab = document.createElement('div');
    tab.className = `doc-tab ${doc.id === state.activeDocId ? 'active' : ''}`;
    
    const title = document.createElement('span');
    title.className = 'doc-tab-title';
    title.textContent = doc.name;
    title.title = doc.name;
    title.addEventListener('click', () => setActiveDocument(doc.id));

    const closeBtn = document.createElement('button');
    closeBtn.className = 'doc-tab-close';
    closeBtn.textContent = '×';
    closeBtn.title = 'Fechar';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeDocument(doc.id);
    });

    tab.appendChild(title);
    tab.appendChild(closeBtn);
    elements.tabsContainer.appendChild(tab);
  });
}

/**
 * Atualiza estatísticas do documento ativo (tamanho, palavras, linhas)
 */
function updateStats() {
  const doc = getActiveDoc();
  if (!doc) return;

  elements.statSize.textContent = formatBytes(doc.size);

  if (doc.category === 'text' || doc.category === 'csv' || doc.category === 'json') {
    const stats = countTextStats(doc.textContent || '');
    elements.statDetails.textContent = `${stats.lines} lin • ${stats.words} pal • ${stats.chars} carac`;
  } else if (doc.category === 'image') {
    elements.statDetails.textContent = `Rot: ${doc.rotation || 0}°`;
  } else if (doc.category === 'pdf') {
    elements.statDetails.textContent = 'Documento PDF';
  }
}

/**
 * Atualiza contador no rodapé
 */
function updateFooter() {
  const count = state.documents.length;
  elements.footerDocCount.textContent = `${count} ${count === 1 ? 'documento aberto' : 'documentos abertos'}`;
}

/**
 * Manipula anonimização LGPD no documento ativo
 */
function handleAnonymizeLgpd() {
  const doc = getActiveDoc();
  if (!doc || !doc.textContent) {
    showToast('Nenhum texto disponível para anonimizar.');
    return;
  }

  const options = {
    cpf: elements.chkCpf.checked,
    cnpj: elements.chkCnpj.checked,
    email: elements.chkEmail.checked,
    phone: elements.chkPhone.checked,
    rg: true
  };

  const { sanitizedText, stats, totalRedacted } = redactSensitiveData(doc.textContent, options);

  if (totalRedacted === 0) {
    showToast('Nenhum dado pessoal sensível encontrado com os critérios selecionados.');
    return;
  }

  doc.textContent = sanitizedText;
  doc.size = new Blob([doc.textContent]).size;
  elements.textEditor.value = sanitizedText;
  updateStats();

  const details = Object.entries(stats)
    .filter(([, count]) => count > 0)
    .map(([label, count]) => `${count} ${label}`)
    .join(', ');

  showToast(`🛡️ Sucesso LGPD: ${totalRedacted} itens anonimizados (${details})!`);
}

/**
 * Aplica transformação de texto genérica
 */
function transformText(transformerFn) {
  const doc = getActiveDoc();
  if (!doc || !doc.textContent) return;

  doc.textContent = transformerFn(doc.textContent);
  doc.size = new Blob([doc.textContent]).size;
  elements.textEditor.value = doc.textContent;
  updateStats();
}

/**
 * Converte para Title Case
 */
function toTitleCase(str) {
  return str.toLowerCase().replace(/(?:^|\s)\w/g, (match) => match.toUpperCase());
}

/**
 * Limpa linhas vazias e espaços extras
 */
function handleCleanSpaces() {
  transformText((text) => {
    return text
      .split('\n')
      .map(line => line.trimEnd())
      .filter((line, i, arr) => line !== '' || (i > 0 && arr[i - 1] !== ''))
      .join('\n');
  });
  showToast('Espaços e linhas vazias redundantes removidos.');
}

/**
 * Busca e substituição
 */
function handleFindAndReplace() {
  const doc = getActiveDoc();
  if (!doc || !doc.textContent) return;

  const findStr = elements.findInput.value;
  const replaceStr = elements.replaceInput.value;
  const useRegex = elements.chkRegex.checked;

  if (!findStr) {
    showToast('Informe o termo que deseja localizar.');
    return;
  }

  const { resultText, replacementsCount, error } = findAndReplace(doc.textContent, findStr, replaceStr, false, useRegex);

  if (error) {
    showToast(`Erro na expressão regular: ${error}`);
    return;
  }

  doc.textContent = resultText;
  doc.size = new Blob([doc.textContent]).size;
  elements.textEditor.value = resultText;
  updateStats();

  showToast(`${replacementsCount} ocorrência(s) substituída(s).`);
}

/**
 * Alterna visualização CSV entre texto e tabela
 */
function toggleCsvMode() {
  const doc = getActiveDoc();
  if (!doc || doc.category !== 'csv') return;

  state.csvMode = state.csvMode === 'text' ? 'table' : 'text';

  if (state.csvMode === 'table') {
    elements.btnToggleCsvView.textContent = 'Alternar para Editor de Texto';
    elements.viewerTextContainer.style.display = 'none';
    elements.viewerCsvContainer.style.display = 'flex';
    renderCsvTable(doc.textContent || '');
  } else {
    elements.btnToggleCsvView.textContent = 'Alternar para Visualização em Tabela';
    elements.viewerCsvContainer.style.display = 'none';
    elements.viewerTextContainer.style.display = 'flex';
    elements.textEditor.value = doc.textContent || '';
  }
}

/**
 * Renderiza tabela CSV de forma segura contra injeção de HTML
 */
function renderCsvTable(csvText) {
  elements.csvTableTarget.innerHTML = '';
  const rows = parseCSV(csvText);

  if (!rows.length) {
    elements.csvTableTarget.textContent = 'Arquivo CSV vazio ou sem dados legíveis.';
    return;
  }

  const table = document.createElement('table');
  table.className = 'csv-table';

  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  const headers = rows[0];

  headers.forEach(headerText => {
    const th = document.createElement('th');
    th.textContent = headerText; // textContent evita XSS
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  for (let i = 1; i < rows.length; i++) {
    const tr = document.createElement('tr');
    rows[i].forEach(cellText => {
      const td = document.createElement('td');
      td.textContent = cellText;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);

  elements.csvTableTarget.appendChild(table);
}

/**
 * Formata JSON com indentação
 */
function handleFormatJson() {
  const doc = getActiveDoc();
  if (!doc || !doc.textContent) return;

  try {
    const parsed = JSON.parse(doc.textContent);
    doc.textContent = JSON.stringify(parsed, null, 2);
    elements.textEditor.value = doc.textContent;
    updateStats();
    showToast('JSON formatado com sucesso!');
  } catch (e) {
    showToast('Erro de sintaxe JSON: ' + e.message);
  }
}

/**
 * Minifica JSON
 */
function handleMinifyJson() {
  const doc = getActiveDoc();
  if (!doc || !doc.textContent) return;

  try {
    const parsed = JSON.parse(doc.textContent);
    doc.textContent = JSON.stringify(parsed);
    elements.textEditor.value = doc.textContent;
    updateStats();
    showToast('JSON minificado.');
  } catch (e) {
    showToast('Erro de sintaxe JSON: ' + e.message);
  }
}

/**
 * Rotaciona imagem
 */
async function rotateImage(delta) {
  const doc = getActiveDoc();
  if (!doc || doc.category !== 'image') return;

  doc.rotation = ((doc.rotation || 0) + delta + 360) % 360;
  await applyImageModifications(doc);
}

/**
 * Alterna filtro da imagem (escala de cinza ou inverter)
 */
async function toggleImageFilter(filterName) {
  const doc = getActiveDoc();
  if (!doc || doc.category !== 'image') return;

  doc.filters[filterName] = !doc.filters[filterName];
  await applyImageModifications(doc);
}

/**
 * Reseta modificações da imagem
 */
async function resetImageAdjustments() {
  const doc = getActiveDoc();
  if (!doc || doc.category !== 'image') return;

  doc.rotation = 0;
  doc.filters = { grayscale: false, invert: false };
  doc.currentDataUrl = doc.originalDataUrl;
  elements.imagePreview.src = doc.currentDataUrl;
  updateStats();
  showToast('Imagem redefinida para o original.');
}

/**
 * Aplica modificações de imagem no Canvas
 */
async function applyImageModifications(doc) {
  try {
    const result = await processImageCanvas(doc.originalDataUrl, doc.rotation, doc.filters);
    doc.currentDataUrl = result.dataUrl;
    doc.processedBlob = result.blob;
    doc.size = result.blob.size;
    elements.imagePreview.src = doc.currentDataUrl;
    updateStats();
  } catch (err) {
    console.error('Falha ao processar imagem:', err);
    showToast('Erro ao processar imagem no Canvas.');
  }
}

/**
 * Copia conteúdo do documento ativo
 */
async function handleCopyActiveContent() {
  const doc = getActiveDoc();
  if (!doc) return;

  if (doc.category === 'text' || doc.category === 'csv' || doc.category === 'json') {
    const ok = await copyToClipboard(doc.textContent || '');
    if (ok) showToast('Conteúdo copiado para a área de transferência!');
  } else {
    showToast('Cópia rápida de texto disponível para formatos textuais.');
  }
}

/**
 * Baixa arquivo ativo
 */
function handleDownloadActiveDoc() {
  const doc = getActiveDoc();
  if (!doc) return;

  if (doc.category === 'text' || doc.category === 'csv' || doc.category === 'json') {
    triggerFileDownload(doc.textContent || '', doc.name, doc.mimeType);
    showToast(`Download de "${doc.name}" iniciado.`);
  } else if (doc.category === 'image') {
    if (doc.processedBlob) {
      triggerFileDownload(doc.processedBlob, doc.name);
    } else {
      triggerFileDownload(doc.originalDataUrl, doc.name);
    }
    showToast(`Download de "${doc.name}" iniciado.`);
  } else if (doc.category === 'pdf') {
    if (doc.pdfBlob) {
      triggerFileDownload(doc.pdfBlob, doc.name, 'application/pdf');
      showToast(`Download de "${doc.name}" iniciado.`);
    }
  }
}

/**
 * Salva notas do documento com debounce
 */
let notesDebounceTimer;
function handleNotesInput() {
  const doc = getActiveDoc();
  if (!doc) return;

  doc.notes = elements.docNotesInput.value;
  clearTimeout(notesDebounceTimer);
  notesDebounceTimer = setTimeout(async () => {
    await storage.set({ [`notes_${doc.name}`]: doc.notes });
  }, 500);
}

/**
 * Exibe notificação toast
 */
let toastTimer;
function showToast(message) {
  elements.toastMessage.textContent = message;
  elements.toastBanner.style.display = 'flex';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 4000);
}

function hideToast() {
  elements.toastBanner.style.display = 'none';
}

