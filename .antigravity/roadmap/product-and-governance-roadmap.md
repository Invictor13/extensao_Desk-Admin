# Roadmap de Produto e Governança — Desk-Admin

- **Classe Epistêmica:** `APPROVED_DECISION` (Fases Concluídas PR00–PR04) / `HYPOTHESIS_OR_PROPOSAL` (Fases Futuras Sujeitas à Deliberação de Victor)
- **Domínio:** `.antigravity/roadmap/`
- **Fontes Primárias Vinculadas:** [pr-catalog.md](../knowledge/pr-catalog.md), [open-findings-and-drift.md](../memory/open-findings-and-drift.md), [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md)

---

## 1. Fases Concluídas e Homologadas (`APPROVED_DECISION`)

| Fase / PR | Escopo Entregue | Evidência no Repositório | Status |
| :--- | :--- | :--- | :---: |
| **Fase 0 — Fundação (`PR00`)** | Diretivas base ([manifest.md](../rules/manifest.md)) e perfis dos 4 agentes fundadores (`OKAMI`, `VISIO`, `CODIUM`, `LEX`). | Commit `7566f47f` | **CONCLUÍDA** |
| **Fase 1 — Protótipo Inicial (`PR01`)** | Estrutura MV3 (`manifest.json`, `background.js`), higienização LGPD (`redactor.js`), formatadores e manipulador inicial de documentos. | Commit `bcd09bf2` | **CONCLUÍDA** |
| **Fase 2 — Bancada de PDF e Modularização (`PR02`)** | Orquestrador modular [main.js](../../src/sidepanel/main.js) nos 4 modos (`pdf`, `converter`, `text`, `images`), motor `PDF.js` hardened + `pdf-lib`, compressão em 2 modos e gestão de memória de Canvas/Blobs. | Commit `c75b37e9` | **CONCLUÍDA** |
| **Fase 3 — Constituição Multiagente e REX (`PR03`)** | Ponte [AGENTS.md](../../AGENTS.md), agente **REX** ([05-rex-knowledge.md](../agents/05-rex-knowledge.md)), [constitution.md](../orchestration/constitution.md), [workflow-protocol.md](../orchestration/workflow-protocol.md) e [evaluation-rubric.md](../evaluations/evaluation-rubric.md). | Commit `7707db16` | **CONCLUÍDA** |
| **Fase 4 — Arquitetura de Governança em 10 Domínios (`PR04`)** | Organização completa de `.antigravity/` (`core/`, `rules/`, `agents/`, `orchestration/`, `knowledge/`, `memory/`, `rag/`, `roadmap/`, `evaluations/`, `templates/`) com migração *Zero-Breakage*. | Branch `feat/pr04-governance-knowledge-architecture` | **EM HOMOLOGAÇÃO** |

---

## 2. Próximas Etapas Candidatas no Backlog (`HYPOTHESIS_OR_PROPOSAL` — Sujeitas à Priorização de Victor e OKAMI)

> **Nota de Governança:** Nenhum item abaixo pode ser iniciado sem abertura formal da Etapa 1 do [workflow-protocol.md](../orchestration/workflow-protocol.md#L7) e autorização expressa de **Victor** na Etapa 9.

### Candidata A — Correção de *Doc Drift* Externo e Higiene da Raiz (`PR05` sugerida)
- **Objetivo:** Atualizar [README.md](../../README.md) para refletir fielmente a arquitetura modular da `PR02` (`main.js`, 4 modos, `services/pdf/`, `vendor/`) e avaliar a criação de `.gitignore` na raiz (conforme registrado em [open-findings-and-drift.md](../memory/open-findings-and-drift.md)).
- **Critério de Aceite:** `0` divergências entre `README.md` e [architecture-map.md](../knowledge/architecture-map.md).

### Candidata B — Auditoria Empírica e Deliberação sobre `ORPHAN_CANDIDATE` (`PR06` sugerida)
- **Objetivo:** Inspecionar empiricamente os 5 arquivos listados em [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md) (`src/sidepanel/sidepanel.js`, `src/popup/*` e `src/assets/icons/generate-icons.js`), decidir sobre a portabilidade do botão de exemplo LGPD (`btn-load-sample`) e deliberar quais arquivos transitam para `CONFIRMED_INACTIVE`.
- **Critério de Aceite:** Parecer conjunto `CODIUM` + `REX` + `LEX` homologado por `OKAMI` e **Victor**.

### Candidata C — Evolução da Bancada Funcional e Catálogo de Testes Regressivos
- **Objetivo:** Expandir os recursos produtivos client-side no Side Panel conforme priorização de negócio do **OKAMI** e estabelecer checklists de verificação regressiva para os 4 modos da bancada.

