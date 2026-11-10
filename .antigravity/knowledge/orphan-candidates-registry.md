# Registro de Candidatos a Arquivos Órfãos (`ORPHAN_CANDIDATE`)

- **Classe Epistêmica:** `DERIVED_DOC` (auditoria estática de alcance a partir de `manifest.json`)
- **Domínio:** `.antigravity/knowledge/`
- **Fontes Primárias Vinculadas:** [manifest.json](../../manifest.json), [constitution.md](../orchestration/constitution.md#L34-L36), [code-and-orphan-governance.md](../rules/code-and-orphan-governance.md#L25-L41)

---

## 1. Regra de Segurança e Proibição de Descarte Prematuro

Conforme a Regra Constitucional 3.5 ([constitution.md](../orchestration/constitution.md#L34-L36)) e a Deliberação de Victor na PR04:
- **Nenhum arquivo listado abaixo está classificado como `CONFIRMED_INACTIVE` neste momento.**
- Todos permanecem no estágio cautelar **`ORPHAN_CANDIDATE`** até que uma investigação empírica dedicada pelo **CODIUM** e pelo **REX** seja submetida e aprovada pelo **OKAMI** e por **Victor** em PR futura.

---

## 2. Inventário Atual de `ORPHAN_CANDIDATE` em `src/`

| Caminho do Arquivo | Linhas | Evidência de Não Alcance no Runtime MV3 | Relação com o Código Ativo | Classificação Atual |
| :--- | :---: | :--- | :--- | :---: |
| [src/sidepanel/sidepanel.js](../../src/sidepanel/sidepanel.js#L1-L801) | 801 | [src/sidepanel/sidepanel.html](../../src/sidepanel/sidepanel.html#L341-L345) carrega exclusivamente `../vendor/pdflib/pdf-lib.min.js` e `main.js`. Nenhum módulo em `src/` importa `sidepanel.js`. | Controlador monolítico da `PR01`, substituído na `PR02` por [src/sidepanel/main.js](../../src/sidepanel/main.js) e pelos 4 controladores em `src/sidepanel/modules/`. Contém código legado do antigo bloco de notas (`doc-notes`) e amostra RH/LGPD (`btn-load-sample`). | **`ORPHAN_CANDIDATE`** |
| [src/popup/popup.html](../../src/popup/popup.html#L1-L66) | 66 | [manifest.json](../../manifest.json#L15-L22) define `action.default_title` e `action.default_icon`, mas **não declara `default_popup`**. O clique no ícone abre diretamente o Side Panel via `setPanelBehavior({ openPanelOnActionClick: true })` ([background.js](../../src/background/background.js#L9-L13)). | Interface de popup rápido da `PR01`. Nota importante: [text-controller.js](../../src/sidepanel/modules/text-lgpd/text-controller.js#L112-L126) ainda verifica a chave `sidepanel_pending_import` que era gravada por `popup.js`. | **`ORPHAN_CANDIDATE`** |
| [src/popup/popup.css](../../src/popup/popup.css#L1-L232) | 232 | Referenciado apenas por [src/popup/popup.html](../../src/popup/popup.html#L7). | Folha de estilos exclusiva do popup da `PR01`. | **`ORPHAN_CANDIDATE`** |
| [src/popup/popup.js](../../src/popup/popup.js#L1-L62) | 62 | Referenciado apenas por [src/popup/popup.html](../../src/popup/popup.html#L64). Envia mensagem `{ action: 'OPEN_SIDE_PANEL' }` na L43, para a qual não há listener em [src/background/background.js](../../src/background/background.js). | Script do popup da `PR01` que grava `popup_scratchpad` e `sidepanel_pending_import` em `chrome.storage.local`. | **`ORPHAN_CANDIDATE`** |
| [src/assets/icons/generate-icons.js](../../src/assets/icons/generate-icons.js#L1-L124) | 124 | Importa módulos nativos do Node.js (`fs`, `path`, `zlib`, `url` nas L9–L12), incompatíveis com execução no browser. Não é importado por nenhum arquivo de runtime. | Utilitário auxiliar de desenvolvimento offline usado na `PR01` para gerar os arquivos estáticos `icon16.png`, `icon48.png` e `icon128.png`. | **`ORPHAN_CANDIDATE`** *(Utilitário Offline Dev)* |

---

## 3. Requisitos Pendentes para Deliberação Futura

Antes de qualquer decisão sobre os itens acima em PR futura:
1. **`src/popup/*`:** **OKAMI** e **Victor** devem decidir se o recurso de rascunho rápido (`popup_scratchpad` / `sidepanel_pending_import`) será descartado definitivamente ou reintegrado dentro do próprio Side Panel.
2. **`src/sidepanel/sidepanel.js`:** **CODIUM** deve confirmar se a função de amostra rápida de teste LGPD (`btn-load-sample`) presente no legado deve ser portada para `TextLgpdController` antes de transicionar `sidepanel.js` para `CONFIRMED_INACTIVE`.
3. **`src/assets/icons/generate-icons.js`:** Definir se permanece como script utilitário de build/dev documentado ou se é movido para fora de `src/`.

