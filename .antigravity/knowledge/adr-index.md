# Índice de Decisões Arquiteturais (ADRs) — Desk-Admin

- **Classe Epistêmica:** `APPROVED_DECISION`
- **Domínio:** `.antigravity/knowledge/`
- **Fontes Primárias Vinculadas:** [manifest.json](../../manifest.json), [constitution.md](../orchestration/constitution.md), [pdf-engine.js](../../src/services/pdf/pdf-engine.js), [file-handlers.js](../../src/utils/file-handlers.js)

---

## Registro de ADRs Homologadas

### ADR-001 — Processamento 100% Client-Side e Isolamento de Rede (PR00 / PR01)
- **Status:** `APPROVED_DECISION` (Vigente e Pétrea)
- **Contexto:** Documentos administrativos contêm dados pessoais e empresariais sensíveis sujeitos à LGPD/GDPR.
- **Decisão:** Toda leitura, conversão, higienização e manipulação de PDF/Texto/Imagem ocorre exclusivamente na memória local do navegador, sem chamadas de rede ou telemetria.
- **Evidência no Código:** [manifest.json](../../manifest.json#L11-L14) (permissões restritas a `sidePanel` e `storage`, sem `host_permissions`) e [manifest.md](../rules/manifest.md#L5).

---

### ADR-002 — Interface Principal Exclusiva no Chrome Side Panel (PR02)
- **Status:** `APPROVED_DECISION` (Vigente)
- **Contexto:** A manipulação de páginas de PDF e tabelas CSV exige área vertical contínua lado a lado com a navegação do usuário, superior ao espaço volátil de um Popup.
- **Decisão:** Configurar `chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })` no Service Worker ([src/background/background.js](../../src/background/background.js#L9-L13)) e apontar `side_panel.default_path` para `src/sidepanel/sidepanel.html` ([manifest.json](../../manifest.json#L27-L29)).
- **Consequência:** O diretório `src/popup/` deixou de ser referenciado em `manifest.json` e passou à condição de `ORPHAN_CANDIDATE`.

---

### ADR-003 — Arquitetura Modular de 4 Domínios no Side Panel (PR02)
- **Status:** `APPROVED_DECISION` (Vigente)
- **Contexto:** O controlador monolítico `src/sidepanel/sidepanel.js` (801 linhas) dificultava a manutenção isolada e o controle de estados da nova Bancada de PDF.
- **Decisão:** Adotar [src/sidepanel/main.js](../../src/sidepanel/main.js#L1-L112) (`DeskAdminOrchestrator`) orquestrando 4 controladores desacoplados: `PdfWorkbenchController`, `ConverterController`, `TextLgpdController` e `ImageToolsController`.
- **Consequência:** O arquivo legado `src/sidepanel/sidepanel.js` permaneceu no disco sem importadores ativos, sendo classificado como `ORPHAN_CANDIDATE`.

---

### ADR-004 — Duplo Motor Local de PDF (`PDF.js` Hardened + `pdf-lib`) e Proteção de Fidelidade (PR02)
- **Status:** `APPROVED_DECISION` (Vigente)
- **Contexto:** Necessidade de renderizar miniaturas fiéis e inspecionar estrutura de PDFs sem permitir execução de scripts internos do PDF nem corromper documentos assinados/criptografados.
- **Decisão:**
  1. Vendorizar localmente `PDF.js v6.5.438` (leitura/renderização/inspeção) e `pdf-lib v1.17.1` (reconstrução estrutural e criação de PDF).
  2. Fixar hardening em `buildHardenedPdfJsParams` ([src/services/pdf/pdf-engine.js](../../src/services/pdf/pdf-engine.js#L79-L105)): `isEvalSupported: false`, `enableXfa: false`, `disableAutoFetch: true`, `disableStream: true`.
  3. Bloquear degradação silenciosa via `evaluateExportFidelityGate` e clonagem defensiva de bytes (`cloneBytes`).

---

### ADR-005 — Gestão Determinística de Memória Gráfica e Ciclo de Vida de Blob URLs (PR02)
- **Status:** `APPROVED_DECISION` (Vigente)
- **Contexto:** Renderização de múltiplas páginas em `<canvas>` e geração de Blob URLs podem esgotar a memória do Side Panel ou interromper downloads se revogados precocemente.
- **Decisão:**
  1. Separar Blob URLs de visualização (`activeViewUrlsByDoc`, revogadas ao fechar o documento) de Blob URLs de download (`activeDownloadUrls`, revogadas após `DOWNLOAD_URL_TTL_MS = 60000` ms) em [src/utils/file-handlers.js](../../src/utils/file-handlers.js#L68-L165).
  2. Limitar a fila de miniaturas a `MAX_CONCURRENT_RENDERS = 2` com `IntersectionObserver` e zerar dimensões de `<canvas>` via `releaseCanvasMemory` ([src/sidepanel/modules/pdf-workbench/pdf-thumbnails.js](../../src/sidepanel/modules/pdf-workbench/pdf-thumbnails.js#L12-L80)).

---

### ADR-006 — Governança Constitucional de 5 Agentes e Segregação de Modos do REX (PR03)
- **Status:** `APPROVED_DECISION` (Vigente)
- **Contexto:** Necessidade de auditoria baseada em evidências, memória arquitetural e preservação das instruções fundadoras sem risco de autoaprovação ou edição indevida de código.
- **Decisão:** Instituir a Constituição Multiagente ([constitution.md](../orchestration/constitution.md)), o Protocolo de 10 Etapas ([workflow-protocol.md](../orchestration/workflow-protocol.md)) e o agente **REX** ([05-rex-knowledge.md](../agents/05-rex-knowledge.md)) com segregação estrita entre Modo Auditor (`READ-ONLY`) e Modo Bibliotecário (`RESTRICTED-WRITE` em `.antigravity/`), mantendo bloqueio perpétuo sobre `src/`, `manifest.json` e os 5 arquivos fundadores.

---

### ADR-007 — Reestruturação Aditiva de `.antigravity/` em 10 Domínios Canônicos (PR04)
- **Status:** `APPROVED_DECISION` (Homologada por Victor na Deliberação da PR04)
- **Contexto:** Separar identidade (`core/`), regras (`rules/`), agentes (`agents/`), orquestração (`orchestration/`), conhecimento canônico (`knowledge/`), memória operacional (`memory/`), especificação futura de RAG (`rag/`), roadmap (`roadmap/`), avaliações (`evaluations/`) e modelos (`templates/`) sem quebrar referências existentes.
- **Decisão:** Adotar migração 100% aditiva (*Zero-Breakage*), preservando todos os caminhos já existentes e mantendo `AGENTS.md` enxuto (< 4 KB) na raiz.

