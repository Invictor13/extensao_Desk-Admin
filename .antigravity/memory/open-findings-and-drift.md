# Registro de Achados Abertos e Defasagem Documental (*Doc Drift*)

- **Classe Epistêmica:** `DERIVED_DOC` (Memória Operacional de pendências verificadas empiricamente)
- **Domínio:** `.antigravity/memory/`
- **Fontes Primárias Vinculadas:** [README.md](../../README.md), [`.gitignore`](../../.gitignore), [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md)

---

## 1. Histórico e Estado de Alertas de *Doc Drift* (Documentação vs. Código Real)

| ID | Arquivo Afetado | Evidência Empírica da Divergência | Ação Executada / Verificação | Status |
| :---: | :--- | :--- | :--- | :---: |
| **DRIFT-01** | [README.md](../../README.md#L122-L190) | A árvore de pastas em `README.md` descrevia a arquitetura da `PR01` (`src/popup/*` e `src/sidepanel/sidepanel.js`), omitindo o entrypoint real [src/sidepanel/main.js](../../src/sidepanel/main.js), os 4 módulos em `src/sidepanel/modules/`, os serviços em `src/services/pdf/` e as bibliotecas em `src/vendor/`. | Árvore de diretórios reescrita na `PR05` (`bb233d45`) e refinada na `PR06` com a classificação `CONFIRMED_INACTIVE` / `DEV_OFFLINE_UTILITY`, em total paridade com [architecture-map.md](../knowledge/architecture-map.md). | **RESOLVIDO (PR05 — `bb233d45`)** |
| **DRIFT-02** | [README.md](../../README.md#L35-L94) | As seções funcionais de `README.md` afirmavam que o PDF era visualizado via *"iframe nativo"* e citavam *"Área de Parecer / Anotações"*, substituídos pela Bancada de PDF (`PDF.js` + `pdf-lib`) na `PR02`. | Lista de recursos e arquitetura funcional sincronizadas na `PR05` (`bb233d45`) com os 4 modos atuais (`pdf`, `converter`, `text`, `images`). | **RESOLVIDO (PR05 — `bb233d45`)** |
| **DRIFT-03** | [active-context.md](active-context.md), [pr-catalog.md](../knowledge/pr-catalog.md), [product-and-governance-roadmap.md](../roadmap/product-and-governance-roadmap.md) e [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md) | Após o commit da `PR05` (`bb233d45`), os documentos de memória/catálogo ainda apontavam a `PR05` como entrega em curso e o link de `checkPendingImports()` em `orphan-candidates-registry.md` apontava para `#L112-L126` em vez de `#L141-L154`. | Sincronização completa pós-`PR05` executada na `PR06` e âncora corrigida para [text-controller.js](../../src/sidepanel/modules/text-lgpd/text-controller.js#L141-L154). | **RESOLVIDO (PR06)** |

---

## 2. Pendências Técnicas e de Higiene de Repositório Identificadas

| ID | Escopo | Descrição Verificada | Ação Executada / Condição para PR Futura | Status |
| :---: | :--- | :--- | :--- | :---: |
| **PEND-01** | Arquivos Órfãos e Consumidor Residual em `src/` | Os 5 arquivos listados em [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md) passaram por tripla validação empírica na `PR06`: `src/sidepanel/sidepanel.js`, `src/popup/popup.html`, `src/popup/popup.css` e `src/popup/popup.js` transitaram para **`CONFIRMED_INACTIVE`**, e `src/assets/icons/generate-icons.js` transitou para **`DEV_OFFLINE_UTILITY`**. | Permanecem fisicamente no disco por restrição expressa de escopo da `PR06` (zero deleção e zero edição em `src/**`). O consumidor órfão inofensivo (*no-op*) `TextLgpdController.checkPendingImports()` ([text-controller.js](../../src/sidepanel/modules/text-lgpd/text-controller.js#L141-L154) e [main.js](../../src/sidepanel/main.js#L57)) permanece catalogado para remoção conjunta quando **Victor** autorizar a exclusão física de `src/popup/*` em PR futura (`PR07` sugerida). | **AUDITADO E CLASSIFICADO (PR06) / EXCLUSÃO FÍSICA PENDENTE DE PR FUTURA** |
| **PEND-02** | Raiz do Repositório ([`.gitignore`](../../.gitignore)) e Precedência DLP (`VETO-LEX-PR06-01`) | `.gitignore` criado na `PR05` (`bb233d45`), porém continha desnegações finais (`!src/**` e `!.antigravity/**`) que anulavam o bloqueio de segredos e artefatos sensíveis dentro de `src/` e `.antigravity/`. | Saneado na `PR06` com arquitetura *DLP-first* (remoção de `!src/**` e `!.antigravity/**`), comprovado empiricamente via `git check-ignore -v --no-index` com 100% de bloqueio para 20 caminhos sensíveis aninhados e 100% de preservação dos arquivos legítimos do projeto. | **RESOLVIDO (Criado na PR05 — `bb233d45` / Hardened DLP-First na PR06)** |


