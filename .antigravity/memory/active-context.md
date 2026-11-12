# Contexto Operacional Ativo — Desk-Admin

- **Classe Epistêmica:** `DERIVED_DOC` (Memória Operacional atualizada a cada PR homologada)
- **Domínio:** `.antigravity/memory/`
- **Fontes Primárias Vinculadas:** [AGENTS.md](../../AGENTS.md), [pr-catalog.md](../knowledge/pr-catalog.md), [architecture-map.md](../knowledge/architecture-map.md), [product-and-governance-roadmap.md](../roadmap/product-and-governance-roadmap.md)

---

## 1. Estado Atual do Repositório e da Extensão

- **Versão do Manifesto ([manifest.json](../../manifest.json#L4)):** `0.1.0` (Manifest V3).
- **Última PR Integrada:** **PR26 a PR29 (Ciclo Glow Up 2.0 — Zero Scrolling Mandate, Backgrounds Vivos & Global Sound FX Engine)** — Conclusão integral e autônoma de todas as PRs solicitadas por Victor:
  - **PR26 (Bancada LGPD):** Cyber-Compliance Studio escuro (`#0f172a`), HUD Radar Circular SVG com dashoffset reativo, matriz 2x3 de domínios sensíveis com badges ao vivo, seletor de máscara em 1 linha, laser scan beam animado e motor de áudio sintetizado Web Audio API (`src/utils/sound-fx.js`).
  - **PR27 (Compactador Multimídia):** Console Cinema Pro com preview letterbox contido (zero blowout de altura), flash visual fotográfico e shutter sound na captura de snapshots HD, extração rápida de áudio WAV, medidor gráfico "Weight Loss" e slider manual contínuo de MB.
  - **PR28 (Conversor Multiformato):** Esteira Industrial sem rolagem interna via grade 2x2 de presets (100% visíveis simultaneamente), Data-Grid escuro amber glow para planilhas CSV/JSON com separador Brasil (;) e exportação direta para Excel/Sheets, e controles de velocidade para áudios/vídeos de WhatsApp.
  - **PR29 (Bancada de PDF):** Mesa de luz editorial com física 3D em papel, halo carmesim de seleção, ilha de ferramentas flutuante em 1 linha (Todas, Inverter, Limpar, Inverter Ordem, Girar 90°, Excluir, Extrair, Carimbo) e dock inferior ancorado com estimativa em tempo real.
  - **Design System Global & Viewport 100vh:** Trava absoluta de viewport em 100vh com eliminação irrestrita de barras de rolagem de janela em qualquer resolução (600px a 4K). Canvas de partículas vivas ativo e translúcido em todas as páginas, alternando dinamicamente para a paleta cromática do modo ativo. Efeitos sonoros sintetizados táteis por delegação global em 100% dos botões e cartões da aplicação.
- **PRs Anteriores:** **PR21 a PR25** (OS-01 a OS-05 — Pente Fino e Glow Up Inicial), **PR19.2** (Aura Radial Atmosférica e Física de Mola Elástica na Mesa), **PR19 & PR20** (Identidade Visual Definitiva e Modal do Desenvolvedor), **PR18** (Módulo PDF, Toasts e Polimento v1.0), **PR17** (Redesenho Ergonômico do Compactador Multimídia e Bancada LGPD), **PR16** (Revolução Visual do Design System e Mesa 3D Adaptativa), **PR15** (Sincronização de Navegação Fullscreen, Header Widescreen e Rodapé de Victor Ladislau Viana), **PR14** (RAG Local Autônomo e Governança Determinística), **PR13** (Nova Bancada LGPD em 2 Colunas e Motor DLP Contextual), **PR12** (Módulo Compactador Multimídia Local e Extirpação do Modo Imagens), **PR 11.2** (Saneamento de Clichês de IA e Refinamento Ergonômico do Conversor), **PR 11.1** (Suíte Multiformato com Motor de Vídeo e Layout em 2 Colunas), **PR11** (Conversor Multiformato Base), **PR10.2** (Refinamento de Front-End Clean e Modais), **PR10.1** (Hotfix emergencial de sintaxe no compressor), **PR10** (Suíte Definitiva do Editor de PDF), **PR09** (Bancada Visual de PDF), **PR08** (Nova Mesa de Trabalho 3D e Navegação Global).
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
