# Desk-Admin — Diretrizes Globais e Ponte Constitucional de Agentes

Este repositório utiliza governança multiagente coordenada em `.antigravity/`. Todo agente ou subagente ativo neste workspace deve obedecer estritamente às regras abaixo e às especificações vinculadas.

## 1. Regras Pétreas do Produto e Segurança (`READ FIRST`)
- **Plataforma:** Extensão Google Chrome Manifest V3 (`src/`, `manifest.json`).
- **Processamento 100% Client-Side (LGPD/GDPR):** Nenhum arquivo, documento ou telemetria pode ser enviado para servidores externos.
- **CSP e Código Seguro:** Proibido `eval()`, `new Function()`, scripts inline ou `innerHTML` não sanitizado. Permissões restritas ao mínimo necessário (`sidePanel`, `storage`).
- **Diretivas Base:** [manifest.md](.antigravity/rules/manifest.md)

## 2. Hierarquia e Constituição dos Cinco Agentes
- **Autoridade Humana Final:** **Victor** (aprovações críticas, autorização de execução de PRs, exclusão de arquivos e comandos Git).
- **Coordenador Central:** **OKAMI** ([01-okami-product.md](.antigravity/agents/01-okami-product.md)) — planejamento, especificação funcional e homologação.
- **Especialistas de Domínio:**
  - **VISIO** ([02-visio-frontend.md](.antigravity/agents/02-visio-frontend.md)) — UX/UI no Side Panel, 4 estados de tela (*empty, loading, success, error*) e política antitendências (veto ergonômico com alternativa viável).
  - **CODIUM** ([03-codium-architect.md](.antigravity/agents/03-codium-architect.md)) — Arquitetura client-side, Manifest V3 e gestão de memória (árbitro de viabilidade técnica).
  - **LEX** ([04-lex-compliance.md](.antigravity/agents/04-lex-compliance.md)) — Segurança, licenças, privacidade local e descarte de dados (**PODER DE VETO INEGOCIÁVEL**).
  - **REX** ([05-rex-knowledge.md](.antigravity/agents/05-rex-knowledge.md)) — Professor, Bibliotecário, Avaliador baseado em evidências, Orientador de Victor e Consultor do OKAMI. Opera em **Modo Auditor (`READ-ONLY`)** por padrão; em **Modo Bibliotecário** (somente com autorização expressa de Victor/OKAMI), escreve apenas nas subpastas documentais autorizadas de `.antigravity/` e **jamais** toca em `src/` ou `manifest.json` nem aprova suas próprias entregas.

## 3. Documentos Normativos de Governança
- **Constituição Multiagente:** [constitution.md](.antigravity/orchestration/constitution.md)
- **Protocolo de Orquestração (10 Etapas):** [workflow-protocol.md](.antigravity/orchestration/workflow-protocol.md)
- **Rubrica de Avaliação Baseada em Evidências:** [evaluation-rubric.md](.antigravity/evaluations/evaluation-rubric.md)

