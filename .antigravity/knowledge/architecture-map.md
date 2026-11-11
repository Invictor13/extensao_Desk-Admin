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

## 2. Orquestrador e Navegação da Mesa de Trabalho

O arquivo [src/sidepanel/main.js](../../src/sidepanel/main.js) define a classe `DeskAdminOrchestrator`, que coordena a navegação entre a **Mesa de Trabalho** (`desk`) e os quatro modos da bancada (`MODES = ['desk', 'pdf', 'converter', 'compressor', 'text']`), instanciando quatro controladores modulares isolados por domínio:

| Modo | Identificador (`data-mode-tab` / `data-mode-panel`) | Controlador Responsável | Módulos e Serviços Consumidos | Responsabilidade Verificada no Código |
| :--- | :---: | :--- | :--- | :--- |
| **0. Mesa de Trabalho (Hub)** | `desk` | `DeskAdminOrchestrator` ([main.js](../../src/sidepanel/main.js)) | [sidepanel.html](../../src/sidepanel/sidepanel.html), [sidepanel.css](../../src/sidepanel/sidepanel.css) | Ponto de entrada padrão: visualização em cartões táteis com ícones sóbrios para seleção de ferramentas, atalho rápido para cada modo e botão de retorno global `← Voltar à Mesa`. |
| **1. Bancada de PDF** | `pdf` | `PdfWorkbenchController` ([pdf-controller.js](../../src/sidepanel/modules/pdf-workbench/pdf-controller.js#L25-L945)) | [pdf-thumbnails.js](../../src/sidepanel/modules/pdf-workbench/pdf-thumbnails.js), [pdf-actions.js](../../src/sidepanel/modules/pdf-workbench/pdf-actions.js), [pdf-engine.js](../../src/services/pdf/pdf-engine.js), [pdf-compressor.js](../../src/services/pdf/pdf-compressor.js), [file-handlers.js](../../src/utils/file-handlers.js), [formatters.js](../../src/utils/formatters.js) | Inspeção de fidelidade PDF, detecção de criptografia/assinaturas, grade de miniaturas assíncronas (`PdfThumbnailScheduler`), seleção/rotação/exclusão/reordenação (`PdfPagePlanState`) e exportação/compressão em modo `standard` ou `high`. |
| **2. Conversor Multiformato Pro** | `converter` | `ConverterController` ([converter-controller.js](../../src/sidepanel/modules/converter/converter-controller.js)) | [video-converter.js](../../src/services/video/video-converter.js), [audio-converter.js](../../src/services/audio/audio-converter.js), [pdf-engine.js](../../src/services/pdf/pdf-engine.js), [file-handlers.js](../../src/utils/file-handlers.js), [formatters.js](../../src/utils/formatters.js) | Bancada multiformato em 2 colunas: extração de áudio e captura de frames HD de vídeos (`.mp4`/`.webm`/`.mov`), conversão de áudios de WhatsApp (`.ogg`/`.opus` ➔ WAV) com mini-player nativo, consolidação de imagens em PDF e cross-format PNG/JPG/WebP/AVIF, e conversão tabular CSV ⇄ JSON com prévia e cópia para Excel/Sheets. |
| **3. Bancada LGPD & Higienização (PR13)** | `text` | `LgpdWorkbenchController` ([lgpd-controller.js](../../src/sidepanel/modules/lgpd-workbench/lgpd-controller.js)) | [lgpd-service.js](../../src/services/lgpd/lgpd-service.js), [file-handlers.js](../../src/utils/file-handlers.js), [formatters.js](../../src/utils/formatters.js) | Bancada de higienização e conformidade LGPD em 2 colunas: Welcome Hub tátil, visualizador comparativo (Original vs. Anonimizado), motor DLP contextual para nomes de titulares, datas de nascimento, endereços/CEPs, senhas/credenciais, salários/valores e dados bancários/PIX, 4 estilos de máscara (Tags Didáticas, Tarja Preta ████, Asteriscos •••• e Confidencial) e cópia/download imediato. |
| **4. Compactador Multimídia (PR12)** | `compressor` | `MediaCompressorController` ([media-compressor-controller.js](../../src/sidepanel/modules/media-compressor/media-compressor-controller.js)) | [media-compressor.js](../../src/services/media/media-compressor.js), [file-handlers.js](../../src/utils/file-handlers.js), [formatters.js](../../src/utils/formatters.js) | Bancada multimídia em 2 colunas (Palco ao Vivo + Estação de Controle): compactação agressiva e inteligente de fotos (JPEG/WebP), vídeos corporativos (WebCodecs/MediaRecorder com controle de bitrate e resolução) e áudios longos (downsampling via Web Audio API) com No-Bloat Guarantee e presets administrativos (E-mail 10/25 MB, Portais e-CAC/PJe 5 MB, WhatsApp Web). Substitui integralmente o antigo módulo de imagens. |

---

## 3. Camada de Serviços e Utilitários Compartilhados

| Caminho do Arquivo | Símbolos Exportados | Função Arquitetural |
| :--- | :--- | :--- |
| [src/services/lgpd/lgpd-service.js](../../src/services/lgpd/lgpd-service.js) | `MASK_STYLES`, `LGPD_CATEGORIES`, `LGPD_PRESETS`, `sanitizeLgpdText` | Motor DLP (Data Loss Prevention) contextual para higienização e anonimização de dados pessoais civis, contatos, localização, dados bancários, salários e credenciais com 4 estilos de máscara. |
| [src/services/media/media-compressor.js](../../src/services/media/media-compressor.js) | `MEDIA_PRESETS`, `compressImageFile`, `compressVideoFile`, `compressAudioFile` | Motor de compactação multimídia 100% local com presets calibrados para fotos, vídeos e áudios, redução de bitrate/resolução e Guarda de Não-Inflação (No-Bloat Guarantee). |
| [src/services/video/video-converter.js](../../src/services/video/video-converter.js) | `extractAudioFromVideo`, `captureVideoFrame`, `convertVideo`, `formatVideoDuration` | Motor de vídeo 100% local com extração nativa de áudio para WAV 16-bit PCM via Web Audio API, captura de snapshot HD via Canvas e transcodificação local via MediaRecorder. |
| [src/services/audio/audio-converter.js](../../src/services/audio/audio-converter.js) | `convertAudioToWav`, `encodeAudioBufferToWav`, `formatAudioDuration` | Motor de áudio 100% local com decodificação nativa via Web Audio API (`AudioContext`) e codificação direta para RIFF WAV 16-bit PCM (sem bibliotecas externas e sem violação de CSP). |
| [src/services/pdf/pdf-engine.js](../../src/services/pdf/pdf-engine.js#L1-L642) | `getPdfLib`, `PdfSecurityError`, `PdfCorruptedError`, `PdfFidelityError`, `buildHardenedPdfJsParams`, `openPdfJsDocument`, `inspectPdfFidelity`, `evaluateExportFidelityGate`, `exportStructuralPdf` | Motor PDF 100% local com hardening do PDF.js (`isEvalSupported: false`, `enableXfa: false`, `disableAutoFetch: true`, `disableStream: true`) e reconstrução estrutural via `pdf-lib`. |
| [src/services/pdf/pdf-compressor.js](../../src/services/pdf/pdf-compressor.js#L1-L349) | `processAndExportPdf` | Pipeline de exportação e compressão em 2 modos: `standard` (otimização estrutural com Object Streams) e `high` (rasterização controlada em Canvas a 144–150 DPI, JPEG `q=0.72`). |
| [src/utils/file-handlers.js](../../src/utils/file-handlers.js#L1-L375) | `readFileAsText`, `readFileAsDataURL`, `readFileAsArrayBuffer`, `cloneBytes`, `createViewObjectUrl`, `revokeViewObjectUrl`, `revokeDocumentViewUrls`, `triggerFileDownload`, `copyToClipboard`, `parseCSV`, `releaseCanvasMemory`, `processImageCanvas` | I/O client-side, clonagem defensiva de buffers, gerenciador centralizado de ciclo de vida de Blob URLs (escopo de visualização vs. download com TTL de 60s) e liberação determinística de memória de `<canvas>`. |
| [src/utils/redactor.js](../../src/utils/redactor.js#L1-L104) | `LGPD_PATTERNS`, `redactSensitiveData`, `findAndReplace` | Motor de anonimização por expressões regulares para dados pessoais sensíveis (CPF, CNPJ, E-mail, Telefone, RG) e substituição textual segura. |
| [src/utils/formatters.js](../../src/utils/formatters.js#L1-L87) | `formatBytes`, `formatDate`, `countTextStats`, `getDocumentCategory` | Formatação de tamanhos em bytes, datas (`pt-BR`), contagem de linhas/palavras/caracteres e classificação de arquivos por MIME/extensão. |
| [src/utils/storage.js](../../src/utils/storage.js#L1-L111) | `storage` (`get`, `set`, `remove`, `clear`) | Abstração assíncrona para `chrome.storage.local` com fallback prefixado (`deskadmin_`) para `localStorage`. |

---

## 4. Bibliotecas Vendorizadas (`src/vendor/`) e Utilitários Offline (`DEV_OFFLINE_UTILITY`)

- **Bibliotecas Locais Ativas:**
  - `src/vendor/pdfjs/`: `pdf.min.mjs` e `pdf.worker.min.mjs` (PDF.js v6.5.438, Apache-2.0).
  - `src/vendor/pdflib/`: `pdf-lib.min.js` e `pdf-lib.esm.min.js` (pdf-lib v1.17.1, MIT).
- **Utilitário Offline de Desenvolvimento (`DEV_OFFLINE_UTILITY`):**
  - `src/assets/icons/generate-icons.js` (script Node.js offline gerador dos binários oficiais `icon16.png`, `icon48.png` e `icon128.png`).
- **Histórico de Arquivos Legados da PR01 (Auditados na PR06 e Excluídos na PR07 — ver [orphan-candidates-registry.md](orphan-candidates-registry.md)):**
  - Os 4 artefatos inativos da `PR01` (`src/sidepanel/sidepanel.js`, `src/popup/popup.html`, `src/popup/popup.css` e `src/popup/popup.js`) foram removidos do repositório na `PR07` sob autorização de Victor, eliminando código morto e dependências de DOM obsoletas.

---

## 5. Ferramental de Governança e RAG Local (`.antigravity/rag/` — PR14)

Os utilitários abaixo operam 100% offline em Node.js no ambiente de desenvolvimento/governança, sem empacotamento ou injeção em `manifest.json`:

| Arquivo | Símbolos Exportados | Função Arquitetural | Status |
| :--- | :--- | :--- | :---: |
| [.antigravity/rag/indexer.js](../../.antigravity/rag/indexer.js) | `findRepoRoot`, `tokenize`, `buildIndex` | Indexador determinístico que varre a allowlist de governança (`.antigravity/**/*.md`, `AGENTS.md`), aplica filtro DLP estrito (bloqueio de transcripts, `.git` e dados de teste), divide documentos por seções com linhas de início/fim e compila o `knowledge-index.json`. | **ATIVO** |
| [.antigravity/rag/search.js](../../.antigravity/rag/search.js) | `loadOrBuildIndex`, `searchKnowledge`, `formatResultsCli` | Motor de busca e CLI de alta densidade baseado no algoritmo Okapi BM25 com ponderação contextual por títulos/breadcrumbs e geração de links clicáveis formatados (`file:///...#L`). | **ATIVO** |
| [.antigravity/rag/knowledge-index.json](../../.antigravity/rag/knowledge-index.json) | Estrutura JSON (`RECONSTRUCTIBLE_INDEX`) | Índice compilado com metadados, frequências de documento (`docFreq`), vocabulário e blocos estruturados de conhecimento. | **ATIVO** |



