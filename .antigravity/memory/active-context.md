# Contexto Operacional Ativo — Desk-Admin

- **Classe Epistêmica:** `DERIVED_DOC` (Memória Operacional atualizada a cada PR homologada)
- **Domínio:** `.antigravity/memory/`
- **Fontes Primárias Vinculadas:** [AGENTS.md](../../AGENTS.md), [pr-catalog.md](../knowledge/pr-catalog.md), [architecture-map.md](../knowledge/architecture-map.md), [product-and-governance-roadmap.md](../roadmap/product-and-governance-roadmap.md)

---

## 1. Estado Atual do Repositório e da Extensão

- **Versão do Manifesto ([manifest.json](../../manifest.json#L4)):** `0.1.0` (Manifest V3).
- **Última PR Integrada:** **PR21 a PR25 (Ordens de Serviço OS-01 a OS-05 — Pente Fino e Glow Up Geral de Bancadas)** — Conclusão autônoma de todas as ordens de serviço solicitadas por Victor:
  - **PR21 (OS-01):** Bancada LGPD em 2 Colunas, Termômetro de Privacidade em tempo real, Split Diff com rolagem sincronizada, 5 domínios sensíveis com contadores vivos, e-mail de amostra corporativo (`LGPD_SAMPLE_EMAIL`) e gerador de relatório Markdown auditável.
  - **PR22 (OS-02):** Compactador Multimídia com Palco Cinema 16:9 contido (max-height 350px), detecção de resolução de vídeo, Quick Tools (Snapshot PNG HD e extração de áudio WAV), e Medidor Gráfico Comparativo de Peso ("Weight Loss Meter").
  - **PR23 (OS-03):** Conversor Multiformato com eliminação radical de rolagem interna vertical em presets (`max-height: none`), compactação ergonômica de cards com 100% de visibilidade simultânea e botões de velocidade (1x, 1.25x, 1.5x, 2x) para vídeos e áudios de WhatsApp.
  - **PR24 (OS-04):** Bancada de PDF com física tátil 3D, spring flip elástico na rotação de páginas, lupa fit-to-screen e grid adaptativo widescreen.
  - **PR25 (OS-05):** Unificação do Design System com aura atmosférica reativa no cabeçalho corporativo (`data-active-mode`: PDF vermelho, Conversor âmbar, LGPD esmeralda, Compactador azul) e rodapé estável de Victor Ladislau Viana.
- **PRs Anteriores:** **PR19.2** (Aura Radial Atmosférica e Física de Mola Elástica na Mesa), **PR19 & PR20** (Identidade Visual Definitiva e Modal do Desenvolvedor), **PR18** (Módulo PDF, Toasts e Polimento v1.0), **PR17** (Redesenho Ergonômico do Compactador Multimídia e Bancada LGPD), **PR16** (Revolução Visual do Design System e Mesa 3D Adaptativa), **PR15** (Sincronização de Navegação Fullscreen, Header Widescreen e Rodapé de Victor Ladislau Viana), **PR14** (RAG Local Autônomo e Governança Determinística), **PR13** (Nova Bancada LGPD em 2 Colunas e Motor DLP Contextual), **PR12** (Módulo Compactador Multimídia Local e Extirpação do Modo Imagens), **PR 11.2** (Saneamento de Clichês de IA e Refinamento Ergonômico do Conversor), **PR 11.1** (Suíte Multiformato com Motor de Vídeo e Layout em 2 Colunas), **PR11** (Conversor Multiformato Base), **PR10.2** (Refinamento de Front-End Clean e Modais), **PR10.1** (Hotfix emergencial de sintaxe no compressor), **PR10** (Suíte Definitiva do Editor de PDF), **PR09** (Bancada Visual de PDF), **PR08** (Nova Mesa de Trabalho 3D e Navegação Global).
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
