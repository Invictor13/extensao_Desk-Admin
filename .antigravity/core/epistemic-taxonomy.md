# Taxonomia Epistêmica e Regras de Rastreabilidade — Desk-Admin

- **Classe Epistêmica:** `SOURCE_OF_TRUTH`
- **Domínio:** `.antigravity/core/`
- **Fontes Primárias Vinculadas:** [constitution.md](../orchestration/constitution.md#L40-L42), [evaluation-rubric.md](../evaluations/evaluation-rubric.md#L22)

---

## 1. As Cinco Classes Epistêmicas Obrigatórias

Conforme estabelecido na Regra Constitucional 3.7 ([constitution.md](../orchestration/constitution.md#L40-L42)), todo documento técnico, catálogo, especificação ou relatório em `.antigravity/` deve identificar explicitamente sua classe epistêmica:

| Classe Epistêmica | Definição Normativa | Exemplos no Repositório | Regra de Citação |
| :--- | :--- | :--- | :--- |
| **`SOURCE_OF_TRUTH`** | Fonte primária normativa ou executável que define o comportamento real do código ou a lei constitucional vigente. | `manifest.json`, `src/**`, `AGENTS.md`, `rules/manifest.md`, `agents/01..05-*.md`, `orchestration/constitution.md`, `orchestration/workflow-protocol.md`, `evaluations/evaluation-rubric.md`. | Pode ser citada diretamente como regra ou implementação ativa, sempre acompanhada de link clicável (`file://#L`). |
| **`APPROVED_DECISION`** | Decisão arquitetural (ADR), especificação funcional ou PR formalmente homologada por **Victor** e pelo **OKAMI**. | Registros em `knowledge/adr-index.md`, `knowledge/pr-catalog.md` (PR00 a PR04) e itens aprovados em `roadmap/`. | Deve referenciar o commit hash ou a PR em que foi homologada por Victor. |
| **`DERIVED_DOC`** | Documentação técnica, inventário, mapa de código, memória operacional ou relatório de auditoria extraído empiricamente das fontes primárias. | `knowledge/architecture-map.md`, `knowledge/orphan-candidates-registry.md`, `knowledge/third-party-licenses.md`, `memory/*`, `evaluations/pr-audits/*`, `templates/*`. | Subordinada ao código-fonte ativo (`src/`). Em caso de divergência (*Doc Drift*), prevalece o código-fonte e o documento derivado deve ser atualizado. |
| **`HYPOTHESIS_OR_PROPOSAL`** | Proposta arquitetural ainda não implementada, item de backlog futuro ou meta de engenharia (*Target SLO*) ainda não medida empiricamente. | Especificações em `rag/rag-architecture-spec.md`, metas de latência/precisão em `rag/indexing-and-dlp-policy.md` e fases futuras em `roadmap/`. | **Jamais** pode ser citada como funcionalidade existente, decisão consumada ou resultado comprovado. |
| **`RECONSTRUCTIBLE_INDEX`** | Artefato de índice local derivado que pode ser integralmente regerado a partir dos documentos canônicos. | Futuros índices locais de busca em `.antigravity/rag/` (quando autorizados e implementados em PR futura). | Não constitui fonte primária de verdade; pode ser descartado e reconstruído a qualquer momento. |

---

## 2. Regras de Rastreabilidade e Proibição de Especulação

1. **Ancoragem Empírica Obrigatória:** Toda afirmação sobre o funcionamento da extensão deve apontar para o arquivo e intervalo de linhas correspondente em `src/` ou `manifest.json` (Indicador 7 de [evaluation-rubric.md](../evaluations/evaluation-rubric.md#L22)).
2. **Proibição de Conteúdo Especulativo:** É vedado inventar métricas, históricos de PRs não verificados, dependências inexistentes ou comportamentos não presentes no código.
3. **Distinção entre Fato Verificado e Meta Futura (`Target SLO`):** Objetivos de desempenho de componentes ainda não construídos (como o futuro motor RAG local) devem ser rotulados como `Target SLO (Não Medido)`.

