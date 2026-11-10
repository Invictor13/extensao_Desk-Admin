/**
 * Desk-Admin - Sidepanel Controller
 * Diretrizes: Codium (Engenharia & Manifest V3) e Visio (Design & Front-End)
 * 100% Client-Side. Sem eval(), sem scripts inline, com sanitização rígida de DOM.
 */

'use strict';

// Definições de configuração para cada ferramenta
const TOOL_CONFIGS = {
  pdf: {
    id: 'pdf',
    title: 'Editor de PDF',
    description: 'Arraste os arquivos PDF que deseja visualizar, unir ou manipular páginas localmente.',
    tag: 'PDF Local',
    accept: '.pdf,application/pdf',
    allowedText: 'Formatos aceitos: PDF (.pdf)',
    actionLabel: 'Abrir no Editor de PDF'
  },
  converter: {
    id: 'converter',
    title: 'Conversor de Arquivos',
    description: 'Arraste imagens, planilhas ou documentos para converter sem tráfego de dados externo.',
    tag: 'Multi-formato',
    accept: '.pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.json',
    allowedText: 'Formatos aceitos: PDF, Imagens (PNG/JPG/WebP), TXT, CSV, JSON',
    actionLabel: 'Iniciar Conversão Local'
  }
};

// Estado da Aplicação
const appState = {
  activeTool: null,
  files: []
};

// Elementos da Interface
const elements = {
  // Telas
  viewHome: document.getElementById('view-home'),
  viewTool: document.getElementById('view-tool'),

  // Botões de Ferramentas da Bancada
  btnToolPdf: document.getElementById('btn-tool-pdf'),
  btnToolConverter: document.getElementById('btn-tool-converter'),

  // Navegação da Ferramenta
  btnBack: document.getElementById('btn-back'),
  activeToolTag: document.getElementById('active-tool-tag'),
  activeToolTitle: document.getElementById('active-tool-title'),
  activeToolDesc: document.getElementById('active-tool-desc'),

  // Dropzone
  dropZone: document.getElementById('drop-zone'),
  fileInput: document.getElementById('file-input'),
  btnTriggerFile: document.getElementById('btn-trigger-file'),
  dropAllowedTypes: document.getElementById('drop-allowed-types'),

  // Listagem de Arquivos
  filesSummaryPanel: document.getElementById('files-summary-panel'),
  filesCount: document.getElementById('files-count'),
  filesList: document.getElementById('files-list'),
  btnClearFiles: document.getElementById('btn-clear-files'),

  // Ação
  btnExecuteAction: document.getElementById('btn-execute-action'),
  actionBtnText: document.getElementById('action-btn-text')
};

/**
 * Inicialização dos Event Listeners
 */
document.addEventListener('DOMContentLoaded', () => {
  setupNavigationEvents();
  setupDropzoneEvents();
});

/**
 * Configura navegação entre a bancada e a visualização da ferramenta
 */
function setupNavigationEvents() {
  elements.btnToolPdf.addEventListener('click', () => {
    openToolView('pdf');
  });

  elements.btnToolConverter.addEventListener('click', () => {
    openToolView('converter');
  });

  elements.btnBack.addEventListener('click', () => {
    returnToHomeView();
  });

  elements.btnClearFiles.addEventListener('click', () => {
    clearFileList();
  });

  elements.btnExecuteAction.addEventListener('click', () => {
    handleExecuteTool();
  });
}

/**
 * Abre a visualização da ferramenta selecionada
 * @param {'pdf' | 'converter'} toolKey 
 */
function openToolView(toolKey) {
  const config = TOOL_CONFIGS[toolKey];
  if (!config) return;

  appState.activeTool = toolKey;
  clearFileList();

  // Atualiza metadados visuais da ferramenta ativa
  elements.activeToolTitle.textContent = config.title;
  elements.activeToolDesc.textContent = config.description;
  elements.activeToolTag.textContent = config.tag;
  elements.dropAllowedTypes.textContent = config.allowedText;
  elements.actionBtnText.textContent = config.actionLabel;
  elements.fileInput.setAttribute('accept', config.accept);

  // Transição de telas: esconde bancada, exibe ferramenta
  elements.viewHome.hidden = true;
  elements.viewHome.classList.remove('active');

  elements.viewTool.hidden = false;
  elements.viewTool.classList.add('active');
}

/**
 * Retorna para a bancada principal
 */
function returnToHomeView() {
  appState.activeTool = null;
  clearFileList();

  // Transição de telas: esconde ferramenta, exibe bancada
  elements.viewTool.hidden = true;
  elements.viewTool.classList.remove('active');

  elements.viewHome.hidden = false;
  elements.viewHome.classList.add('active');
}

/**
 * Configura os manipuladores de arrastar e soltar (Drag and Drop)
 */
function setupDropzoneEvents() {
  const zone = elements.dropZone;

  // Clique no container ou botão dispara seleção de arquivos
  zone.addEventListener('click', (e) => {
    if (e.target !== elements.btnTriggerFile) {
      elements.fileInput.click();
    }
  });

  elements.btnTriggerFile.addEventListener('click', (e) => {
    e.stopPropagation();
    elements.fileInput.click();
  });

  // Acessibilidade via teclado
  zone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      elements.fileInput.click();
    }
  });

  // Eventos de Drag & Drop
  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.stopPropagation();
    zone.classList.add('drag-over');
  });

  zone.addEventListener('dragleave', (e) => {
    e.preventDefault();
    e.stopPropagation();
    zone.classList.remove('drag-over');
  });

  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    zone.classList.remove('drag-over');

    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesSelected(Array.from(e.dataTransfer.files));
    }
  });

  // Seleção nativa de arquivos via input
  elements.fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFilesSelected(Array.from(e.target.files));
      elements.fileInput.value = ''; // Reseta input para permitir recarregar o mesmo arquivo
    }
  });
}

/**
 * Processa a lista de arquivos recebida e atualiza a UI
 * @param {File[]} newFiles 
 */
function handleFilesSelected(newFiles) {
  const toolConfig = TOOL_CONFIGS[appState.activeTool];

  newFiles.forEach((file) => {
    // Validação básica se for editor de PDF estrito
    if (appState.activeTool === 'pdf' && !file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      console.warn(`[Desk-Admin] Arquivo ignorado por não ser PDF: ${file.name}`);
      return;
    }

    // Evita duplicidade de arquivos com mesmo nome e tamanho
    const alreadyExists = appState.files.some(
      (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified
    );

    if (!alreadyExists) {
      appState.files.push(file);
    }
  });

  renderFilesList();
}

/**
 * Renderiza a lista de arquivos de forma segura contra injeção de HTML
 */
function renderFilesList() {
  const container = elements.filesSummaryPanel;
  const list = elements.filesList;
  const count = elements.filesCount;
  const btnExecute = elements.btnExecuteAction;

  list.innerHTML = '';

  if (appState.files.length === 0) {
    container.hidden = true;
    btnExecute.disabled = true;
    count.textContent = '0';
    return;
  }

  container.hidden = false;
  btnExecute.disabled = false;
  count.textContent = String(appState.files.length);

  appState.files.forEach((file, index) => {
    const li = document.createElement('li');
    li.className = 'file-item';

    const infoDiv = document.createElement('div');
    infoDiv.className = 'file-info';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'file-name';
    nameSpan.textContent = file.name; // Seguro contra XSS
    nameSpan.title = file.name;

    const metaSpan = document.createElement('span');
    metaSpan.className = 'file-meta';
    metaSpan.textContent = `${formatBytes(file.size)} • ${file.type || 'Tipo desconhecido'}`;

    infoDiv.appendChild(nameSpan);
    infoDiv.appendChild(metaSpan);

    const btnRemove = document.createElement('button');
    btnRemove.type = 'button';
    btnRemove.className = 'btn-remove-file';
    btnRemove.setAttribute('aria-label', `Remover ${file.name}`);
    btnRemove.textContent = '✕';
    btnRemove.addEventListener('click', (e) => {
      e.stopPropagation();
      removeFileAtIndex(index);
    });

    li.appendChild(infoDiv);
    li.appendChild(btnRemove);
    list.appendChild(li);
  });
}

/**
 * Remove um arquivo específico pelo índice
 * @param {number} index 
 */
function removeFileAtIndex(index) {
  if (index >= 0 && index < appState.files.length) {
    appState.files.splice(index, 1);
    renderFilesList();
  }
}

/**
 * Limpa toda a lista de arquivos carregados
 */
function clearFileList() {
  appState.files = [];
  renderFilesList();
}

/**
 * Formata bytes em representação amigável e legível
 * @param {number} bytes 
 * @returns {string}
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  if (!bytes || isNaN(bytes)) return '-';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

/**
 * Disparo da ação funcional da ferramenta
 */
function handleExecuteTool() {
  if (appState.files.length === 0) return;

  const toolName = TOOL_CONFIGS[appState.activeTool]?.title || 'Ferramenta';
  console.log(`[Desk-Admin] Inicializando ${toolName} para ${appState.files.length} arquivo(s) localmente.`);
  
  // Salva metadados da sessão recente no storage local (client-side)
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.set({
      deskadmin_last_tool: {
        tool: appState.activeTool,
        filesCount: appState.files.length,
        timestamp: Date.now()
      }
    });
  }
}

