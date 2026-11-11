# Contexto Operacional Ativo — Desk-Admin

- **Classe Epistêmica:** `DERIVED_DOC` (Memória Operacional atualizada a cada PR homologada)
- **Domínio:** `.antigravity/memory/`
- **Fontes Primárias Vinculadas:** [AGENTS.md](../../AGENTS.md), [pr-catalog.md](../knowledge/pr-catalog.md), [architecture-map.md](../knowledge/architecture-map.md)

---

## 1. Estado Atual do Repositório e da Extensão

- **Versão do Manifesto ([manifest.json](../../manifest.json#L4)):** `0.1.0` (Manifest V3).
- **Última PR Integrada:** **PR 11.2** (`refactor/pr11-2-clean-converter-and-anti-ai-cliche` — *APLICADA / EM HOMOLOGAÇÃO POR VICTOR*) — Saneamento de Clichês de IA e Refinamento Ergonômico: cabeçalho limpo com apenas `[← Mesa]` e `Conversor Multiformato` centralizado (sem abas, sufixos ou botão de limpar no empty state); 4 cartões centralizados (`Vídeos`, `Áudios`, `Imagens e Documentos`, `Planilhas`) com ícones ampliados (60px) e sem sub-botões redundantes; dropzone direto e sem badges de jargão de IA (`Arraste qualquer arquivo aqui ou clique para selecionar.`); registro pedagógico do REX sobre o vício de IA para nortear o futuro "glow up" do projeto.
- **PRs Anteriores:** **PR 11.1** (Suíte Multiformato com Motor de Vídeo e Layout em 2 Colunas), **PR11** (Conversor Multiformato Base), **PR10.2** (Refinamento de Front-End Clean e Modais), **PR10.1** (Hotfix emergencial de sintaxe no compressor), **PR10** (Suíte Definitiva do Editor de PDF: Guarda de Não-Inflação, saneamento de telas em branco, extração seletiva `✂️ Extrair` e carimbos corporativos `🔖 Carimbo / Pág.`), **PR09** (Bancada Visual de PDF, Densidade Vertical, Layout Victor em 2 colunas, Lupa Full-HD fit-to-screen e Modal de Exportação), **PR08** (Nova Mesa de Trabalho 3D e Navegação Global).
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

---

## 3. Prioridades Ativas do Backlog Oficial (Diretrizes de Victor — 2026-11-11)

1. **PR12 — Compactador Multimídia Local (Fotos, Vídeos, Imagens e Áudios) (`APPROVED_DECISION`):**
   - Substituição e extirpação definitiva do antigo "Modo Imagens" (rotação/scan).
   - Compressão agressiva e inteligente 100% client-side para fotos, vídeos corporativos e áudios longos, com foco em limites de e-mail (10 MB / 25 MB) e portais (PJe, e-CAC, SEI).
   - Adoção da arquitetura visual de excelência da PR 11.2 (2 colunas, alta densidade, sem clichês de IA).

2. **PR13 — Nova Bancada LGPD & Higienização Avançada de Dados (`APPROVED_DECISION`):**
   - Reformulação total do módulo LGPD: abandono da interface desordenada atual e adoção do layout de alta densidade consagrado na Bancada PDF e no Conversor Multiformato.
   - Hardening e expansão do motor DLP contextual para sanar o déficit crítico auditado por Victor: cobertura de Nomes, Datas de Nascimento, Endereços, Senhas/Credenciais, Salários/Valores Monetários e Dados Bancários/Agência/Conta/PIX, além de parsing seguro de links.

