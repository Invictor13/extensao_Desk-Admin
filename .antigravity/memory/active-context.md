# Contexto Operacional Ativo — Desk-Admin

- **Classe Epistêmica:** `DERIVED_DOC` (Memória Operacional atualizada a cada PR homologada)
- **Domínio:** `.antigravity/memory/`
- **Fontes Primárias Vinculadas:** [AGENTS.md](../../AGENTS.md), [pr-catalog.md](../knowledge/pr-catalog.md), [architecture-map.md](../knowledge/architecture-map.md)

---

## 1. Estado Atual do Repositório e da Extensão

- **Versão do Manifesto ([manifest.json](../../manifest.json#L4)):** `0.1.0` (Manifest V3).
- **Última PR Integrada em `main`:** **PR07** (`chore/pr07-controlled-legacy-cleanup` — *CONCLUÍDA / MERGED*) — Remoção física controlada dos 4 arquivos legados inativos (`src/sidepanel/sidepanel.js`, `src/popup/*`), limpeza cirúrgica de `checkPendingImports()` em [src/sidepanel/modules/text-lgpd/text-controller.js](../../src/sidepanel/modules/text-lgpd/text-controller.js) e em [src/sidepanel/main.js](../../src/sidepanel/main.js), com preservação do utilitário `src/assets/icons/generate-icons.js` (`PEND-01` resolvido).
- **Entrega Atual:** **PR08** (`feat/pr08-workbench-desk-navigation-3d` — *EM EXECUÇÃO / DESENVOLVIMENTO*) — Nova Mesa de Trabalho (Hub Principal 3D tátil com textura dot-grid, cartões ampliados com badges funcionais e retorno global), eliminação da barra de abas e padronização do Design System em todos os modos operacionais.
- **Entrypoints Ativos de Runtime:**
  - Service Worker: [src/background/background.js](../../src/background/background.js)
  - Side Panel HTML: [src/sidepanel/sidepanel.html](../../src/sidepanel/sidepanel.html)
  - Orquestrador JS: [src/sidepanel/main.js](../../src/sidepanel/main.js) (`DeskAdminOrchestrator` com Mesa e 4 modos: `desk`, `pdf`, `converter`, `text`, `images`).

---

## 2. Regras de Ouro para Consulta Rápida pelo OKAMI e Especialistas

1. **Inviolabilidade dos 5 Arquivos Fundadores:** `.antigravity/rules/manifest.md` e `.antigravity/agents/01` a `04` jamais podem ser editados ([constitution.md](../orchestration/constitution.md#L29)).
2. **Segregação do REX:** O REX opera em Modo Auditor (`READ-ONLY`) por padrão e nunca toca em `src/` ou `manifest.json` ([05-rex-knowledge.md](../agents/05-rex-knowledge.md#L6-L20)).
3. **Checkpoint Humano (Etapa 9):** Nenhuma modificação de arquivo ocorre antes da autorização expressa de **Victor** ([workflow-protocol.md](../orchestration/workflow-protocol.md#L16)).
4. **Higiene de Memória:** Este arquivo contém exclusivamente estado estrutural do projeto; é proibido gravar trechos de `transcript.jsonl`, tokens ou dados pessoais (LGPD).

