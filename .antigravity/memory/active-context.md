# Contexto Operacional Ativo — Desk-Admin

- **Classe Epistêmica:** `DERIVED_DOC` (Memória Operacional atualizada a cada PR homologada)
- **Domínio:** `.antigravity/memory/`
- **Fontes Primárias Vinculadas:** [AGENTS.md](../../AGENTS.md), [pr-catalog.md](../knowledge/pr-catalog.md), [architecture-map.md](../knowledge/architecture-map.md)

---

## 1. Estado Atual do Repositório e da Extensão

- **Versão do Manifesto ([manifest.json](../../manifest.json#L4)):** `0.1.0` (Manifest V3).
- **Último Commit Registrado em `main` (`.git/logs/HEAD`):** `78d2737a36bf28c1f7cfafaf95f29f21096a5932` (`Merge pull request #2 from Invictor13/audit/pr06-orphan-integrity` — `PR06`).
- **Entrega Atual:** **PR06** (`audit/pr06-orphan-integrity` — **CONCLUÍDA / INTEGRADA**) — Auditoria empírica multiagente e reclassificação de `src/sidepanel/sidepanel.js` e `src/popup/*` para `CONFIRMED_INACTIVE`, preservação de `src/assets/icons/generate-icons.js` como `DEV_OFFLINE_UTILITY`, correção determinística DLP-first do `.gitignore` (`VETO-LEX-PR06-01`) e sincronização documental pós-`PR05`, sem exclusão física de arquivos e sem qualquer alteração em `src/**` ou `manifest.json`. **PR07** em fase preliminar de especificação (*READ-ONLY* de `PEND-01`).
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

