# Contexto Operacional Ativo — Desk-Admin

- **Classe Epistêmica:** `DERIVED_DOC` (Memória Operacional atualizada a cada PR homologada)
- **Domínio:** `.antigravity/memory/`
- **Fontes Primárias Vinculadas:** [AGENTS.md](../../AGENTS.md), [pr-catalog.md](../knowledge/pr-catalog.md), [architecture-map.md](../knowledge/architecture-map.md)

---

## 1. Estado Atual do Repositório e da Extensão

- **Versão do Manifesto ([manifest.json](../../manifest.json#L4)):** `0.1.0` (Manifest V3).
- **Última PR Integrada:** **PR08** (`feat/pr08-workbench-desk-navigation-3d` — *CONCLUÍDA / HOMOLOGADA*) — Nova Mesa de Trabalho (Hub Principal 3D tátil com textura dot-grid, cartões ampliados com badges funcionais e retorno global), eliminação da barra de abas e padronização do Design System em todos os modos operacionais.
- **Entrega Atual:** **PR 9.3** (`fix/pr09-3-immersive-scale-spring-animations` — *IMPLEMENTADA / AGUARDANDO HOMOLOGAÇÃO*) — Escala Desktop Imersiva Widescreen (Mesa de Trabalho 1080px, Cards PDF 290-360px com palco 380px e miniaturas dinâmicas de 380x268px / 300x424px, Modal de Lupa 1150px Full-HD com escala PDF.js 2.4), Sistema de Animações Táteis (física spring em rotações, elevação hover suave, botões flutuantes táteis, shimmer de progresso e transições fluidas) sob especificação do VISIO e coordenação do OKAMI.
- **PRs Anteriores da Fase 9:** **PR 9.1** (Refatoração Visual da Bancada PDF e Presets), **PR 9.2** (Instância Única e Pop-up Modal de Exportação).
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

