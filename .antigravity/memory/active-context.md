# Contexto Operacional Ativo — Desk-Admin

- **Classe Epistêmica:** `DERIVED_DOC` (Memória Operacional atualizada a cada PR homologada)
- **Domínio:** `.antigravity/memory/`
- **Fontes Primárias Vinculadas:** [AGENTS.md](../../AGENTS.md), [pr-catalog.md](../knowledge/pr-catalog.md), [architecture-map.md](../knowledge/architecture-map.md)

---

## 1. Estado Atual do Repositório e da Extensão

- **Versão do Manifesto ([manifest.json](../../manifest.json#L4)):** `0.1.0` (Manifest V3).
- **Último Commit Registrado em `main` (`.git/logs/HEAD`):** `efd3f39` (`Docs: sincronizacao documental pos-merge da PR06` — `main`).
- **Entrega Atual:** **PR07** (`chore/pr07-controlled-legacy-cleanup` — *EM EXECUÇÃO / EM HOMOLOGAÇÃO*) — Remoção física controlada dos 4 arquivos legados inativos (`src/sidepanel/sidepanel.js`, `src/popup/popup.html`, `src/popup/popup.css`, `src/popup/popup.js` e diretório `src/popup/`), limpeza cirúrgica de `checkPendingImports()` em [src/sidepanel/modules/text-lgpd/text-controller.js](../../src/sidepanel/modules/text-lgpd/text-controller.js) e de sua chamada em [src/sidepanel/main.js](../../src/sidepanel/main.js), preservação estrita do utilitário `src/assets/icons/generate-icons.js`, de `manifest.json` e dos dados de usuários.
- **Entrypoints Ativos de Runtime:**
  - Service Worker: [src/background/background.js](../../src/background/background.js)
  - Side Panel HTML: [src/sidepanel/sidepanel.html](../../src/sidepanel/sidepanel.html)
  - Orquestrador JS: [src/sidepanel/main.js](../../src/sidepanel/main.js) (`DeskAdminOrchestrator` com 4 modos: `pdf`, `converter`, `text`, `images`).

---

## 2. Regras de Ouro para Consulta Rápida pelo OKAMI e Especialistas

1. **Inviolabilidade dos 5 Arquivos Fundadores:** `.antigravity/rules/manifest.md` e `.antigravity/agents/01` a `04` jamais podem ser editados ([constitution.md](../orchestration/constitution.md#L29)).
2. **Segregação do REX:** O REX opera em Modo Auditor (`READ-ONLY`) por padrão e nunca toca em `src/` ou `manifest.json` ([05-rex-knowledge.md](../agents/05-rex-knowledge.md#L6-L20)).
3. **Checkpoint Humano (Etapa 9):** Nenhuma modificação de arquivo ocorre antes da autorização expressa de **Victor** ([workflow-protocol.md](../orchestration/workflow-protocol.md#L16)).
4. **Higiene de Memória:** Este arquivo contém exclusivamente estado estrutural do projeto; é proibido gravar trechos de `transcript.jsonl`, tokens ou dados pessoais (LGPD).

