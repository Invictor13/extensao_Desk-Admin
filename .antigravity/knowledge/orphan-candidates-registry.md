# Registro de Auditoria de Arquivos Órfãos e Utilitários Offline (`ORPHAN_CANDIDATE` → `EXCLUÍDO (PR07)` / `DEV_OFFLINE_UTILITY`)

- **Classe Epistêmica:** `APPROVED_DECISION` / `DERIVED_DOC` (auditoria empírica multiagente homologada na PR06 e exclusão física controlada executada na PR07 sob autorização de Victor)
- **Domínio:** `.antigravity/knowledge/`
- **Fontes Primárias Vinculadas:** [manifest.json](../../manifest.json), [constitution.md](../orchestration/constitution.md#L34-L36), [code-and-orphan-governance.md](../rules/code-and-orphan-governance.md#L25-L41)

---

## 1. Regra de Governança e Ciclo de Vida dos Órfãos (PR06 e PR07)

Conforme a Regra Constitucional 3.5 ([constitution.md](../orchestration/constitution.md#L34-L36)), a política de governança de órfãos ([code-and-orphan-governance.md](../rules/code-and-orphan-governance.md#L25-L41)) e as deliberações das PRs 06 e 07:
- Na **PR06 (`audit/pr06-orphan-integrity`)**, foi executada a **tripla validação empírica** pelos especialistas **CODIUM** (grafo de dependências e runtime MV3), **VISIO** (alcance de DOM e UX em 320px), **LEX** (superfície de armazenamento e privacidade LGPD) e **REX** (rastreabilidade documental), sob coordenação do **OKAMI** e aprovação de **Victor**, reclassificando os 4 arquivos legados como `CONFIRMED_INACTIVE` e mantendo-os fisicamente no disco.
- Na **PR07 (`chore/pr07-controlled-legacy-cleanup`)**, sob autorização expressa de **Victor**, os 4 artefatos legados (`src/sidepanel/sidepanel.js`, `src/popup/popup.html`, `src/popup/popup.css` e `src/popup/popup.js`) foram **fisicamente removidos** do repositório, juntamente com a remoção cirúrgica do método consumidor residual `checkPendingImports()` em `text-controller.js` e sua chamada em `main.js`.
- O utilitário `src/assets/icons/generate-icons.js` foi **obrigatoriamente preservado** como **`DEV_OFFLINE_UTILITY`**.

---

## 2. Inventário Auditado e Histórico de Ações em `src/`

| Caminho Original do Arquivo | Linhas Originais | Evidência Empírica de Não Alcance no Runtime MV3 | Relação com o Código Ativo e Ação Executada na PR07 | Classificação Final |
| :--- | :---: | :--- | :--- | :---: |
| `src/sidepanel/sidepanel.js` | 801 | [src/sidepanel/sidepanel.html](../../src/sidepanel/sidepanel.html#L341-L345) carrega exclusivamente `../vendor/pdflib/pdf-lib.min.js` e `main.js`. Nenhum módulo em `src/` importava `sidepanel.js`. 24 de 47 IDs de DOM esperados haviam sido extintos na `PR02`. | Controlador monolítico da `PR01`, substituído na `PR02` por [src/sidepanel/main.js](../../src/sidepanel/main.js) e pelos 4 controladores modulares. **Excluído fisicamente na PR07.** | **`EXCLUÍDO (PR07)`** |
| `src/popup/popup.html` | 66 | [manifest.json](../../manifest.json#L15-L22) não declara `default_popup`. O clique de ação abre o Side Panel via [background.js](../../src/background/background.js#L9-L13). | Interface de popup rápido da `PR01`. **Excluído fisicamente na PR07.** | **`EXCLUÍDO (PR07)`** |
| `src/popup/popup.css` | 232 | Referenciado apenas pelo arquivo inativo `src/popup/popup.html`. | Folha de estilos exclusiva do popup da `PR01`. **Excluído fisicamente na PR07.** | **`EXCLUÍDO (PR07)`** |
| `src/popup/popup.js` | 62 | Referenciado apenas por `src/popup/popup.html`. Mensagem `{ action: 'OPEN_SIDE_PANEL' }` não possuía listener em `background.js`. | Script do popup da `PR01` que persistia `popup_scratchpad` e `sidepanel_pending_import`. **Excluído fisicamente na PR07.** | **`EXCLUÍDO (PR07)`** |
| [src/assets/icons/generate-icons.js](../../src/assets/icons/generate-icons.js#L1-L124) | 124 | Importa módulos nativos do Node.js (`fs`, `path`, `zlib`, `url`), incompatíveis com runtime do navegador. | Utilitário auxiliar de desenvolvimento offline e autor comprovado dos binários ativos `icon16.png`, `icon48.png` e `icon128.png` em [manifest.json](../../manifest.json#L6-L21). **Preservado integralmente.** | **`DEV_OFFLINE_UTILITY`** |

---

## 3. Deliberações Concluídas e Ações Executadas (PR06 e PR07)

1. **Descarte Funcional de `btn-load-sample`:** Deliberado não portar o botão de amostra sintética para a interface de produção do modo `Texto & LGPD`, preservando a densidade visual do cabeçalho em `320px` e a política antitendências do **VISIO**.
2. **Veto de Reativação de `popup_scratchpad` e `notes_${doc.name}` (`VETO-LEX-PR06-02`):** Vetada a reativação de rotinas de retenção sem expiração; com a exclusão dos arquivos na PR07, a superfície foi definitivamente extinta.
3. **Limpeza Cirúrgica de `checkPendingImports()` na PR07:** O método consumidor inofensivo `TextLgpdController.checkPendingImports()` e sua chamada em `DeskAdminOrchestrator.init()` ([main.js](../../src/sidepanel/main.js)) foram cirurgicamente removidos, eliminando a consulta redundante a `sidepanel_pending_import` durante a inicialização.
4. **Preservação de [src/assets/icons/generate-icons.js](../../src/assets/icons/generate-icons.js#L1-L124):** Mantido no repositório como utilitário offline de desenvolvimento (`DEV_OFFLINE_UTILITY`), documentado como gerador determinístico dos ícones PNG oficiais da extensão.


