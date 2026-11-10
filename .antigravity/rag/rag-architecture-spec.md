# Especificação Conceitual da Arquitetura RAG Local — Desk-Admin

- **Classe Epistêmica:** `HYPOTHESIS_OR_PROPOSAL` (**NÃO IMPLEMENTADO — Especificação Planejada para PR Futura**)
- **Domínio:** `.antigravity/rag/`
- **Fontes Primárias Vinculadas:** [constitution.md](../orchestration/constitution.md#L37-L42), [05-rex-knowledge.md](../agents/05-rex-knowledge.md#L58-L61), [indexing-and-dlp-policy.md](indexing-and-dlp-policy.md)

---

## 1. Aviso Normativo de Status Epistêmico

> **IMPORTANTE (`HYPOTHESIS_OR_PROPOSAL`):** Conforme determinado por **Victor** na Deliberação da PR04 e pela Regra Constitucional 3.7 ([constitution.md](../orchestration/constitution.md#L40-L42)), este documento descreve **exclusivamente o desenho arquitetural proposto** para futura recuperação de conhecimento local do projeto.
> - **Não existe código executável, indexador ou banco vetorial implementado na PR04.**
> - Nenhuma biblioteca externa ou serviço pago foi ou será introduzido.

---

## 2. Objetivo da Futura Arquitetura de Recuperação Local

Quando autorizada por **Victor** em PR futura, a camada de recuperação de conhecimento (`.antigravity/rag/`) terá como único objetivo acelerar a Etapa 4 e a Etapa 7 do [workflow-protocol.md](../orchestration/workflow-protocol.md#L10-L14), permitindo que o **REX** e o **OKAMI** localizem rapidamente:
1. Decisões arquiteturais homologadas ([adr-index.md](../knowledge/adr-index.md)) e histórico de PRs ([pr-catalog.md](../knowledge/pr-catalog.md)).
2. Mapeamento entre funcionalidades e símbolos de código em `src/` ([architecture-map.md](../knowledge/architecture-map.md)).
3. Regras constitucionais e restrições de segurança/UX (`.antigravity/core/`, `.antigravity/rules/`, `.antigravity/agents/`).

---

## 3. Princípios de Design Propostos (`HYPOTHESIS_OR_PROPOSAL`)

1. **Execução 100% Local e Sem Dependências Pagas ou Remotas:**
   - Qualquer indexação futura operará estritamente offline sobre os arquivos Markdown de `.antigravity/` e cabeçalhos/símbolos públicos de `src/`, sem chamadas a APIs externas de embeddings ou LLMs remotos.
2. **Isolamento Total em Relação ao Runtime da Extensão Chrome:**
   - A camada `.antigravity/rag/` pertence à **governança de desenvolvimento do repositório** e **jamais** é empacotada ou carregada por [manifest.json](../../manifest.json) ou pelos scripts de `src/`.
3. **Natureza Reconstruível dos Índices (`RECONSTRUCTIBLE_INDEX`):**
   - Qualquer manifesto ou índice futuro gerado em `.antigravity/rag/` será classificado como `RECONSTRUCTIBLE_INDEX`: poderá ser excluído e reconstruído deterministicamente a partir dos documentos canônicos em `.antigravity/knowledge/`, `.antigravity/core/` e `.antigravity/rules/`.
4. **Subordinação à Auditoria Conjunta (`CODIUM` + `LEX`):**
   - Conforme [05-rex-knowledge.md](../agents/05-rex-knowledge.md#L14), nenhum script executável pode ser criado em `.antigravity/rag/` sem revisão prévia de código pelo **CODIUM**, auditoria de DLP/segurança pelo **LEX** e autorização expressa de **Victor**.

