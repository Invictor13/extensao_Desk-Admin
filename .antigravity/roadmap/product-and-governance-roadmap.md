# Roadmap de Produto e Governança — Desk-Admin

- **Classe Epistêmica:** `APPROVED_DECISION` (Fases Concluídas PR00–PR06 e Fase 7 / PR07 em Homologação) / `HYPOTHESIS_OR_PROPOSAL` (Fases Futuras Sujeitas à Deliberação de Victor)
- **Domínio:** `.antigravity/roadmap/`
- **Fontes Primárias Vinculadas:** [pr-catalog.md](../knowledge/pr-catalog.md), [open-findings-and-drift.md](../memory/open-findings-and-drift.md), [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md)

---

## 1. Fases Concluídas e em Homologação (`APPROVED_DECISION`)

| Fase / PR | Escopo Entregue | Evidência no Repositório | Status |
| :--- | :--- | :--- | :---: |
| **Fase 0 — Fundação (`PR00`)** | Diretivas base ([manifest.md](../rules/manifest.md)) e perfis dos 4 agentes fundadores (`OKAMI`, `VISIO`, `CODIUM`, `LEX`). | Commit `7566f47f` | **CONCLUÍDA** |
| **Fase 1 — Protótipo Inicial (`PR01`)** | Estrutura MV3 (`manifest.json`, `background.js`), higienização LGPD (`redactor.js`), formatadores e manipulador inicial de documentos. | Commit `bcd09bf2` | **CONCLUÍDA** |
| **Fase 2 — Bancada de PDF e Modularização (`PR02`)** | Orquestrador modular [main.js](../../src/sidepanel/main.js) nos 4 modos (`pdf`, `converter`, `text`, `images`), motor `PDF.js` hardened + `pdf-lib`, compressão em 2 modos e gestão de memória de Canvas/Blobs. | Commit `c75b37e9` | **CONCLUÍDA** |
| **Fase 3 — Constituição Multiagente e REX (`PR03`)** | Ponte [AGENTS.md](../../AGENTS.md), agente **REX** ([05-rex-knowledge.md](../agents/05-rex-knowledge.md)), [constitution.md](../orchestration/constitution.md), [workflow-protocol.md](../orchestration/workflow-protocol.md) e [evaluation-rubric.md](../evaluations/evaluation-rubric.md). | Commit `7707db16` | **CONCLUÍDA** |
| **Fase 4 — Arquitetura de Governança em 10 Domínios (`PR04`)** | Organização completa de `.antigravity/` (`core/`, `rules/`, `agents/`, `orchestration/`, `knowledge/`, `memory/`, `rag/`, `roadmap/`, `evaluations/`, `templates/`) com migração *Zero-Breakage*. | Commit `8f8d758b` | **CONCLUÍDA** |
| **Fase 5 — Documentação Operacional e Higiene Inicial (`PR05`)** | Reescrita de [README.md](../../README.md) alinhada aos 4 modos da `PR02` (`DRIFT-01` e `DRIFT-02` resolvidos), criação de [`.gitignore`](../../.gitignore) na raiz e sincronização documental pós-`PR04`. | Commit `bb233d45` (Merge `31f649e`) | **CONCLUÍDA** |
| **Fase 6 — Auditoria Empírica de Órfãos e Hardening DLP de `.gitignore` (`PR06`)** | Tripla validação empírica de `ORPHAN_CANDIDATE` (`src/sidepanel/sidepanel.js` e `src/popup/*` → `CONFIRMED_INACTIVE`; `generate-icons.js` → `DEV_OFFLINE_UTILITY`), correção DLP-first de [`.gitignore`](../../.gitignore) (`VETO-LEX-PR06-01`) e sincronização da memória operacional sem tocar em `src/**`. | Commit `e699834f` (Merge `78d2737a`) | **CONCLUÍDA** |
| **Fase 7 — Limpeza Controlada de Código Legado e Remoção de Órfãos (`PR07`)** | Exclusão física dos 4 arquivos legados inativos (`src/sidepanel/sidepanel.js`, `src/popup/*`), remoção cirúrgica de `checkPendingImports()` em `text-controller.js` e `main.js`, preservação estrita de `generate-icons.js` e alinhamento documental (`PEND-01` resolvido). | Branch `chore/pr07-controlled-legacy-cleanup` | **EM HOMOLOGAÇÃO** |

---

## 2. Próximas Etapas Candidatas no Backlog (`HYPOTHESIS_OR_PROPOSAL` — Sujeitas à Priorização de Victor e OKAMI)

> **Nota de Governança:** Nenhum item abaixo pode ser iniciado sem abertura formal da Etapa 1 do [workflow-protocol.md](../orchestration/workflow-protocol.md#L7) e autorização expressa de **Victor** na Etapa 9.

### Candidata A — Evolução da Bancada Funcional e Catálogo de Testes Regressivos (`PR08` sugerida)
- **Objetivo:** Expandir os recursos produtivos client-side no Side Panel conforme priorização de negócio do **OKAMI** e estabelecer checklists de verificação regressiva para os 4 modos da bancada (`pdf`, `converter`, `text`, `images`).
- **Critério de Aceite:** Novas funcionalidades 100% locais, aderentes ao Manifest V3, sem adição de permissões externas e aprovadas pelos 5 agentes.

