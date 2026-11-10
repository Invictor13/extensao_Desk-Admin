# Mapa Canônico da Arquitetura — Desk-Admin (`src/` e `manifest.json`)

- **Classe Epistêmica:** `DERIVED_DOC` (extraído empiricamente de `manifest.json` e `src/**`)
- **Domínio:** `.antigravity/knowledge/`
- **Fontes Primárias Vinculadas:** [manifest.json](../../manifest.json), [main.js](../../src/sidepanel/main.js), [background.js](../../src/background/background.js)

---

## 1. Entrypoints Oficiais no Manifest V3 ([manifest.json](../../manifest.json#L1-L34))

| Componente MV3 | Caminho Declarado | Símbolos / Inicialização | Status |
| :--- | :--- | :--- | :--- |
| **Service Worker (`background`)** | [src/background/background.js](../../src/background/background.js#L1-L28) | Listener `chrome.runtime.onInstalled`: configura `chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })` e inicializa chave `deskadmin_session` em `chrome.storage.local`. | **ATIVO** |
| **Side Panel HTML (`side_panel.default_path`)** | [src/sidepanel/sidepanel.html](../../src/sidepanel/sidepanel.html#L1-L346) | Estrutura DOM dos 4 modos operacionais; carrega [sidepanel.css](../../src/sidepanel/sidepanel.css), [pdf-lib.min.js](../../src/vendor/pdflib/pdf-lib.min.js) (L342) e o módulo principal [main.js](../../src/sidepanel/main.js) (L344). | **ATIVO** |
| **Ícones da Extensão (`icons` / `action.default_icon`)** | `src/assets/icons/icon16.png`, `icon48.png`, `icon128.png` | Binários PNG referenciados nas linhas 6–10 e 17–21 de [manifest.json](../../manifest.json#L6-L21). | **ATIVO** |

---

## 2. Orquestrador e Os Quatro Modos do Side Panel

O arquivo [src/sidepanel/main.js](../../src/sidepanel/main.js#L19-L111) define a classe `DeskAdminOrchestrator`, que coordena a navegação por abas (`MODES = ['pdf', 'converter', 'text', 'images']`) e instancia quatro controladores isolados por domínio:

| Modo | Aba (`data-mode-tab`) | Controlador Responsável | Módulos e Serviços Consumidos | Responsabilidade Verificada no Código |
| :--- | :---: | :--- | :--- | :--- |
| **1. Bancada de PDF (Padrão)** | `pdf` | `PdfWorkbenchController` ([pdf-controller.js](../../src/sidepanel/modules/pdf-workbench/pdf-controller.js#L25-L945)) | [pdf-thumbnails.js](../../src/sidepanel/modules/pdf-workbench/pdf-thumbnails.js), [pdf-actions.js](../../src/sidepanel/modules/pdf-workbench/pdf-actions.js), [pdf-engine.js](../../src/services/pdf/pdf-engine.js), [pdf-compressor.js](../../src/services/pdf/pdf-compressor.js), [file-handlers.js](../../src/utils/file-handlers.js), [formatters.js](../../src/utils/formatters.js) | Inspeção de fidelidade PDF, detecção de criptografia/assinaturas, grade de miniaturas assíncronas (`PdfThumbnailScheduler`), seleção/rotação/exclusão/reordenação (`PdfPagePlanState`) e exportação/compressão em modo `standard` ou `high`. |
| **2. Conversor Local** | `converter` | `ConverterController` ([converter-controller.js](../../src/sidepanel/modules/converter/converter-controller.js#L19-L363)) | [pdf-engine.js](../../src/services/pdf/pdf-engine.js) (`getPdfLib`), [file-handlers.js](../../src/utils/file-handlers.js), [formatters.js](../../src/utils/formatters.js) | Conversão local de múltiplas imagens (`PNG`/`JPG`/`WebP`) em um PDF consolidado via `pdf-lib`, conversão entre formatos de imagem via `<canvas>` e conversão tabular `CSV <-> JSON`. |
| **3. Texto, CSV, JSON & LGPD** | `text` | `TextLgpdController` ([text-controller.js](../../src/sidepanel/modules/text-lgpd/text-controller.js#L21-L386)) | [storage.js](../../src/utils/storage.js), [redactor.js](../../src/utils/redactor.js), [file-handlers.js](../../src/utils/file-handlers.js), [formatters.js](../../src/utils/formatters.js) | Anonimização LGPD (`CPF`, `CNPJ`, `E-mail`, `Telefone`, `RG`), transformações de caixa, limpeza de espaços, busca e substituição (texto/Regex), visualização tabular segura de CSV e formatação/minificação de JSON. |
| **4. Imagens** | `images` | `ImageToolsController` ([image-controller.js](../../src/sidepanel/modules/images/image-controller.js#L17-L216)) | [file-handlers.js](../../src/utils/file-handlers.js), [formatters.js](../../src/utils/formatters.js) | Rotação de 90° (esquerda/direita), filtro Preto & Branco / Escala de Cinza (Scan), inversão de cores, restauração da imagem original e download local. |

---

## 3. Camada de Serviços e Utilitários Compartilhados

| Caminho do Arquivo | Símbolos Exportados | Função Arquitetural |
| :--- | :--- | :--- |
| [src/services/pdf/pdf-engine.js](../../src/services/pdf/pdf-engine.js#L1-L642) | `getPdfLib`, `PdfSecurityError`, `PdfCorruptedError`, `PdfFidelityError`, `buildHardenedPdfJsParams`, `openPdfJsDocument`, `inspectPdfFidelity`, `evaluateExportFidelityGate`, `exportStructuralPdf` | Motor PDF 100% local com hardening do PDF.js (`isEvalSupported: false`, `enableXfa: false`, `disableAutoFetch: true`, `disableStream: true`) e reconstrução estrutural via `pdf-lib`. |
| [src/services/pdf/pdf-compressor.js](../../src/services/pdf/pdf-compressor.js#L1-L349) | `processAndExportPdf` | Pipeline de exportação e compressão em 2 modos: `standard` (otimização estrutural com Object Streams) e `high` (rasterização controlada em Canvas a 144–150 DPI, JPEG `q=0.72`). |
| [src/utils/file-handlers.js](../../src/utils/file-handlers.js#L1-L375) | `readFileAsText`, `readFileAsDataURL`, `readFileAsArrayBuffer`, `cloneBytes`, `createViewObjectUrl`, `revokeViewObjectUrl`, `revokeDocumentViewUrls`, `triggerFileDownload`, `copyToClipboard`, `parseCSV`, `releaseCanvasMemory`, `processImageCanvas` | I/O client-side, clonagem defensiva de buffers, gerenciador centralizado de ciclo de vida de Blob URLs (escopo de visualização vs. download com TTL de 60s) e liberação determinística de memória de `<canvas>`. |
| [src/utils/redactor.js](../../src/utils/redactor.js#L1-L104) | `LGPD_PATTERNS`, `redactSensitiveData`, `findAndReplace` | Motor de anonimização por expressões regulares para dados pessoais sensíveis (CPF, CNPJ, E-mail, Telefone, RG) e substituição textual segura. |
| [src/utils/formatters.js](../../src/utils/formatters.js#L1-L87) | `formatBytes`, `formatDate`, `countTextStats`, `getDocumentCategory` | Formatação de tamanhos em bytes, datas (`pt-BR`), contagem de linhas/palavras/caracteres e classificação de arquivos por MIME/extensão. |
| [src/utils/storage.js](../../src/utils/storage.js#L1-L111) | `storage` (`get`, `set`, `remove`, `clear`) | Abstração assíncrona para `chrome.storage.local` com fallback prefixado (`deskadmin_`) para `localStorage`. |

---

## 4. Bibliotecas Vendorizadas (`src/vendor/`), Arquivos Inativos (`CONFIRMED_INACTIVE`) e Utilitários Offline (`DEV_OFFLINE_UTILITY`)

- **Bibliotecas Locais Ativas:**
  - `src/vendor/pdfjs/`: `pdf.min.mjs` e `pdf.worker.min.mjs` (PDF.js v6.5.438, Apache-2.0).
  - `src/vendor/pdflib/`: `pdf-lib.min.js` e `pdf-lib.esm.min.js` (pdf-lib v1.17.1, MIT).
- **Arquivos Não Alcançáveis pelos Entrypoints de `manifest.json` (Auditados na `PR06` — ver [orphan-candidates-registry.md](orphan-candidates-registry.md)):**
  - **Código Legado Inativo (`CONFIRMED_INACTIVE`):** `src/sidepanel/sidepanel.js`, `src/popup/popup.html`, `src/popup/popup.css` e `src/popup/popup.js` (mantidos fisicamente no disco sem exclusão nesta PR; exclusão física sujeita a autorização futura de **Victor**).
  - **Utilitário Offline de Desenvolvimento (`DEV_OFFLINE_UTILITY`):** `src/assets/icons/generate-icons.js` (script Node.js offline gerador dos binários oficiais `icon16.png`, `icon48.png` e `icon128.png`).


