# Contexto Operacional Ativo — Desk-Admin

- **Classe Epistêmica:** `DERIVED_DOC` (Memória Operacional atualizada a cada PR homologada)
- **Domínio:** `.antigravity/memory/`
- **Fontes Primárias Vinculadas:** [AGENTS.md](../../AGENTS.md), [pr-catalog.md](../knowledge/pr-catalog.md), [architecture-map.md](../knowledge/architecture-map.md), [product-and-governance-roadmap.md](../roadmap/product-and-governance-roadmap.md)

---

## 1. Estado Atual do Repositório e da Extensão

- **Versão do Manifesto ([manifest.json](../../manifest.json#L4)):** `0.1.0` (Manifest V3).
- **Última PR Integrada:** **PR19.1** (`feat/pr19.1-reactive-particles-portal-zoom-footer` — *IMPLEMENTADA*) — Refinamento estético de alta conversão: motor de partículas vivas reativas em Canvas (interpolação em tempo real para a cor do card em hover, 0% CPU fora da Mesa), transição de Zoom Portal progressiva em tela cheia (escala 45x com rotação cobrindo a viewport), remoção do botão redundante no topo, título 'Mesa de Trabalho' com shimmer metálico animado, subtítulo com ponto de luz pulsante e rodapé executivo perfeitamente centralizado com tipografia 14px.
- **PRs Anteriores:** **PR19 & PR20** (Identidade Visual Definitiva e Modal do Desenvolvedor), **PR18** (Módulo PDF, Toasts e Polimento v1.0), **PR17** (Redesenho Ergonômico do Compactador Multimídia e Bancada LGPD), **PR16** (Revolução Visual do Design System e Mesa 3D Adaptativa), **PR15** (Sincronização de Navegação Fullscreen, Header Widescreen e Rodapé de Victor Ladislau Viana), **PR14** (RAG Local Autônomo e Governança Determinística), **PR13** (Nova Bancada LGPD em 2 Colunas e Motor DLP Contextual), **PR12** (Módulo Compactador Multimídia Local e Extirpação do Modo Imagens), **PR 11.2** (Saneamento de Clichês de IA e Refinamento Ergonômico do Conversor), **PR 11.1** (Suíte Multiformato com Motor de Vídeo e Layout em 2 Colunas), **PR11** (Conversor Multiformato Base), **PR10.2** (Refinamento de Front-End Clean e Modais), **PR10.1** (Hotfix emergencial de sintaxe no compressor), **PR10** (Suíte Definitiva do Editor de PDF), **PR09** (Bancada Visual de PDF), **PR08** (Nova Mesa de Trabalho 3D e Navegação Global).
- **Entrypoints Ativos de Runtime:**
  - Service Worker: [src/background/background.js](../../src/background/background.js)
  - Side Panel HTML: [src/sidepanel/sidepanel.html](../../src/sidepanel/sidepanel.html)
  - Orquestrador JS: [src/sidepanel/main.js](../../src/sidepanel/main.js) (`DeskAdminOrchestrator` com Mesa e 4 modos: `desk`, `pdf`, `converter`, `compressor`, `text`).

---

## 2. Regras de Ouro para Consulta Rápida pelo OKAMI e Especialistas

1. **Inviolabilidade dos 5 Arquivos Fundadores:** `.antigravity/rules/manifest.md` e `.antigravity/agents/01` a `04` jamais podem ser editados ([constitution.md](../orchestration/constitution.md#L29)).
2. **Segregação do REX:** O REX opera em Modo Auditor (`READ-ONLY`) por padrão e nunca toca em `src/` ou `manifest.json` ([05-rex-knowledge.md](../agents/05-rex-knowledge.md#L6-L20)).
3. **Checkpoint Humano (Etapa 9):** Nenhuma modificação de arquivo ocorre antes da autorização expressa de **Victor** ([workflow-protocol.md](../orchestration/workflow-protocol.md#L16)).
4. **Higiene de Memória:** Este arquivo contém exclusivamente estado estrutural do projeto; é proibido gravar trechos de `transcript.jsonl`, tokens ou dados pessoais (LGPD).

---

## 3. Estado Estratégico do Backlog e Próximas Etapas (Diretrizes de Victor — 2026-11-11)

- **Backlog Original (PR00 a PR14):** **100% CONCLUÍDO E HOMOLOGADO**.
  - Todas as 4 bancadas da Mesa de Trabalho operam em paridade visual e arquitetural de alta densidade (2 colunas, feedback tátil, 100% offline).
  - O ferramental de governança e RAG local determinístico está ativo e operacional em `.antigravity/rag/`.
- **Abertura do Ciclo 2 (Próximas Etapas em Planejamento com Victor):**
  1. *O "Glow Up" Visual & Estético Geral (VISIO):* Polimento de microinterações, transições orgânicas de tela e consistência visual de alto escalão.
  2. *Auditoria de Performance e Empacotamento de Produção (CODIUM & LEX):* Script de build/empacotamento limpo `.zip` para Chrome Web Store e auditoria final de CSP.
  3. *Novas Ferramentas:* Definição de novas demandas conforme rotina e testes de Victor.
