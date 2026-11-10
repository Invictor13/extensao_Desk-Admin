# Registro de Auditoria de Arquivos Órfãos e Utilitários Offline (`ORPHAN_CANDIDATE` → `CONFIRMED_INACTIVE` / `DEV_OFFLINE_UTILITY`)

- **Classe Epistêmica:** `APPROVED_DECISION` / `DERIVED_DOC` (auditoria empírica multiagente homologada na PR06 a partir de `manifest.json` e `src/**`)
- **Domínio:** `.antigravity/knowledge/`
- **Fontes Primárias Vinculadas:** [manifest.json](../../manifest.json), [constitution.md](../orchestration/constitution.md#L34-L36), [code-and-orphan-governance.md](../rules/code-and-orphan-governance.md#L25-L41)

---

## 1. Regra de Governança e Tripla Validação Empírica (PR06)

Conforme a Regra Constitucional 3.5 ([constitution.md](../orchestration/constitution.md#L34-L36)), a política de governança de órfãos ([code-and-orphan-governance.md](../rules/code-and-orphan-governance.md#L25-L41)) e a homologação da **PR06 (`audit/pr06-orphan-integrity`)**:
- Foi executada a **tripla validação empírica** pelos especialistas **CODIUM** (grafo de dependências e runtime MV3), **VISIO** (alcance de DOM e UX em 320px), **LEX** (superfície de armazenamento e privacidade LGPD) e **REX** (rastreabilidade documental), sob coordenação do **OKAMI** e aprovação de **Victor**.
- Os 4 artefatos legados da `PR01` (`src/sidepanel/sidepanel.js`, `src/popup/popup.html`, `src/popup/popup.css` e `src/popup/popup.js`) foram formalmente reclassificados de `ORPHAN_CANDIDATE` para **`CONFIRMED_INACTIVE`**.
- O script `src/assets/icons/generate-icons.js` foi classificado como **`CONFIRMED_INACTIVE` (Runtime MV3) / `DEV_OFFLINE_UTILITY`**.
- **Nenhuma exclusão física no disco foi realizada na PR06:** qualquer remoção futura de arquivos `CONFIRMED_INACTIVE` permanece condicionada a autorização expressa de **Victor** em PR futura dedicada.

---

## 2. Inventário Auditado e Classificação Homologada em `src/`

| Caminho do Arquivo | Linhas | Evidência Empírica de Não Alcance e Incompatibilidade no Runtime MV3 | Relação com o Código Ativo e Impacto de Segurança/UX | Classificação Atual |
| :--- | :---: | :--- | :--- | :---: |
| [src/sidepanel/sidepanel.js](../../src/sidepanel/sidepanel.js#L1-L801) | 801 | [src/sidepanel/sidepanel.html](../../src/sidepanel/sidepanel.html#L341-L345) carrega exclusivamente `../vendor/pdflib/pdf-lib.min.js` e `main.js`. Nenhum módulo em `src/` importa `sidepanel.js`. **24 de 47 IDs de DOM** referenciados em `elements` foram extintos na `PR02` (lançaria `TypeError` imediato na L114 ao tentar registrar listener em `elements.btnBrowse`). | Controlador monolítico da `PR01`, substituído na `PR02` por [src/sidepanel/main.js](../../src/sidepanel/main.js) e pelos 4 controladores em `src/sidepanel/modules/`. Usa `pdfFrame.src` na L370 fora do motor hardened (`pdf-engine.js`) e grava `notes_${doc.name}` em `chrome.storage.local` sem política de descarte na L783 (`VETO-LEX-PR06-02`). | **`CONFIRMED_INACTIVE`** |
| [src/popup/popup.html](../../src/popup/popup.html#L1-L66) | 66 | [manifest.json](../../manifest.json#L15-L22) define `action.default_title` e `action.default_icon`, mas **não declara `default_popup`**. O clique no ícone abre diretamente o Side Panel via `setPanelBehavior({ openPanelOnActionClick: true })` ([background.js](../../src/background/background.js#L9-L13)). | Interface de popup rápido da `PR01`. Nota técnica: [text-controller.js](../../src/sidepanel/modules/text-lgpd/text-controller.js#L141-L154) ainda declara o consumidor `checkPendingImports()` (chamado em [main.js](../../src/sidepanel/main.js#L57)) para a chave `sidepanel_pending_import`, que opera como *no-op* seguro enquanto o popup está inativo. | **`CONFIRMED_INACTIVE`** |
| [src/popup/popup.css](../../src/popup/popup.css#L1-L232) | 232 | Referenciado apenas pelo arquivo inativo [src/popup/popup.html](../../src/popup/popup.html#L7). | Folha de estilos exclusiva do popup da `PR01`. | **`CONFIRMED_INACTIVE`** |
| [src/popup/popup.js](../../src/popup/popup.js#L1-L62) | 62 | Referenciado apenas por [src/popup/popup.html](../../src/popup/popup.html#L63). Envia mensagem `{ action: 'OPEN_SIDE_PANEL' }` na L43, para a qual **não há listener** `chrome.runtime.onMessage` em [src/background/background.js](../../src/background/background.js). | Script do popup da `PR01` que persiste `popup_scratchpad` indefinidamente em `chrome.storage.local` na L25 (`VETO-LEX-PR06-02`) e grava `sidepanel_pending_import` na L57. | **`CONFIRMED_INACTIVE`** |
| [src/assets/icons/generate-icons.js](../../src/assets/icons/generate-icons.js#L1-L124) | 124 | Importa módulos nativos do Node.js (`fs`, `path`, `zlib`, `url` nas L9–L12), incompatíveis com execução no browser/MV3. Não é importado por nenhum arquivo de runtime. | Utilitário auxiliar de desenvolvimento offline e autor comprovado dos binários ativos `icon16.png`, `icon48.png` e `icon128.png` referenciados em [manifest.json](../../manifest.json#L6-L21). | **`CONFIRMED_INACTIVE`** *(Runtime MV3)* / **`DEV_OFFLINE_UTILITY`** |

---

## 3. Deliberações Concluídas na PR06 e Condições para Remoção Futura

Na **PR06 (`audit/pr06-orphan-integrity`)**, os agentes especialistas, **OKAMI** e **Victor** homologaram as seguintes decisões vinculantes:

1. **Descarte Funcional de `btn-load-sample` (`loadSampleDocument` em [sidepanel.js](../../src/sidepanel/sidepanel.js#L257-L291)):** Deliberado **não portar** o botão de amostra sintética para a interface de produção do modo `Texto & LGPD`, preservando a densidade visual do cabeçalho em `320px` e a política antitendências do **VISIO** (foco exclusivo em documentos reais do operador).
2. **Veto de Reativação de `popup_scratchpad` ([popup.js](../../src/popup/popup.js#L11-L28)) e `notes_${doc.name}` ([sidepanel.js](../../src/sidepanel/sidepanel.js#L783)):** O agente **LEX** emitiu veto preventivo (`VETO-LEX-PR06-02`) contra qualquer reativação dessas rotinas de persistência automática sem política de expiração/descarte (TTL), por violarem o princípio de minimização de dados locais (LGPD).
3. **Preservação Temporária de `sidepanel_pending_import` e `TextLgpdController.checkPendingImports()` ([text-controller.js](../../src/sidepanel/modules/text-lgpd/text-controller.js#L141-L154) e [main.js](../../src/sidepanel/main.js#L57)):** Mantido intocado em `src/` nesta PR06 (por ser um *no-op* 100% seguro com auto-remoção `storage.remove(['sidepanel_pending_import'])` na L146 e para respeitar a restrição de zero alteração em `src/**`), devendo ser removido conjuntamente quando **Victor** autorizar a exclusão física futura de `src/popup/*`.
4. **Preservação de [src/assets/icons/generate-icons.js](../../src/assets/icons/generate-icons.js#L1-L124):** Mantido no repositório como utilitário offline de desenvolvimento (`DEV_OFFLINE_UTILITY`), documentado como gerador determinístico dos ícones PNG oficiais da extensão.


