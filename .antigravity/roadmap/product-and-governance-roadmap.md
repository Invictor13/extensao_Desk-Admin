# Roadmap de Produto e Governança — Desk-Admin

- **Classe Epistêmica:** `APPROVED_DECISION` (Fases Concluídas PR00–PR06 e Fase 7 / PR07 em Homologação) / `HYPOTHESIS_OR_PROPOSAL` (Fases Futuras Sujeitas à Deliberação de Victor)
- **Domínio:** `.antigravity/roadmap/`
- **Fontes Primárias Vinculadas:** [pr-catalog.md](../knowledge/pr-catalog.md), [open-findings-and-drift.md](../memory/open-findings-and-drift.md), [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md)

---

## 1. Fases Concluídas e em Homologação (`APPROVED_DECISION`)

| Fase / PR | Escopo Entregue | Evidência no Repositório | Status |
| :--- | :--- | :--- | :---: |
| **Fase 0 — Fundação (`PR00`)** | Diretivas base ([manifest.md](../rules/manifest.md)) e perfis dos 4 agentes fundadores (`OKAMI`, `VISIO`, `CODIUM`, `LEX`). | Commit `7566f47f` | **CONCLUÍDA** |
| **Fase 1 — Protótipo Inicial (`PR01`)** | Estrutura MV3 (`manifest.json`, `background.js`), higienização LGPD (`redactor.js`), formatadores e manipulador inicial de documentos. | Commit `bcd09bf2` | **CONCLUÍDA** |
| **Fase 2 — Bancada de PDF e Modularização (`PR02`)** | Orquestrador modular [main.js](../../src/sidepanel/main.js) nos 4 modos (`pdf`, `converter`, `text`, `images`), motor `PDF.js` hardened + `pdf-lib`, compressão em 2 modos e gestão de memória de Canvas/Blobs. | Commit `c75b37e9` | **CONCLUÍDA** |
| **Fase 3 — Constituição Multiagente e REX (`PR03`)** | Ponte [AGENTS.md](../../AGENTS.md), agente **REX** ([05-rex-knowledge.md](../agents/05-rex-knowledge.md)), [constitution.md](../orchestration/constitution.md), [workflow-protocol.md](../orchestration/workflow-protocol.md) e [evaluation-rubric.md](../evaluations/evaluation-rubric.md). | Commit `7707db16` | **CONCLUÍDA** |
| **Fase 4 — Arquitetura de Governança em 10 Domínios (`PR04`)** | Organização completa de `.antigravity/` (`core/`, `rules/`, `agents/`, `orchestration/`, `knowledge/`, `memory/`, `rag/`, `roadmap/`, `evaluations/`, `templates/`) com migração *Zero-Breakage*. | Commit `8f8d758b` | **CONCLUÍDA** |
| **Fase 5 — Documentação Operacional e Higiene Inicial (`PR05`)** | Reescrita de [README.md](../../README.md) alinhada aos 4 modos da `PR02` (`DRIFT-01` e `DRIFT-02` resolvidos), criação de [`.gitignore`](../../.gitignore) na raiz e sincronização documental pós-`PR04`. | Commit `bb233d45` (Merge `31f649e`) | **CONCLUÍDA** |
| **Fase 6 — Auditoria Empírica de Órfãos e Hardening DLP de `.gitignore` (`PR06`)** | Tripla validação empírica de `ORPHAN_CANDIDATE` (`src/sidepanel/sidepanel.js` e `src/popup/*` → `CONFIRMED_INACTIVE`; `generate-icons.js` → `DEV_OFFLINE_UTILITY`), correção DLP-first de [`.gitignore`](../../.gitignore) (`VETO-LEX-PR06-01`) e sincronização da memória operacional sem tocar em `src/**`. | Commit `e699834f` (Merge `78d2737a`) | **CONCLUÍDA** |
| **Fase 7 — Limpeza Controlada de Código Legado e Remoção de Órfãos (`PR07`)** | Exclusão física dos 4 arquivos legados inativos (`src/sidepanel/sidepanel.js`, `src/popup/*`), remoção cirúrgica de `checkPendingImports()` em `text-controller.js` e `main.js`, preservação estrita de `generate-icons.js` e alinhamento documental (`PEND-01` resolvido). | Merge em `main` | **CONCLUÍDA** |

---

## 2. Próximas Etapas no Backlog Reformulado (`APPROVED_DECISION` para PR08 / `HYPOTHESIS_OR_PROPOSAL` para Fases Futuras)

> **Nota de Governança:** Conforme autorização expressa de **Victor** na Etapa 9 do [workflow-protocol.md](../orchestration/workflow-protocol.md#L16), a **PR08** encontra-se em execução ativa sob coordenação do **OKAMI**.

### Diagnóstico de Mercado e Diretriz Estratégica (Mesa de Trabalho Sóbria)
O usuário corporativo (RH, compras, faturamento, administrativo) necessita de uma **mesa de trabalho digital** tátil, ágil e visualmente limpa no Chrome Side Panel. Veto total a excesso de texto, adornos teatrais e clichês de IA. Cada módulo opera 100% client-side, eliminando riscos de vazamento de dados (LGPD) e superando as limitações e custos de plataformas online de terceiros.

---

### PR08 (Em Execução): A Nova "Mesa de Trabalho" & Redesenho de Navegação
- **Objetivo:** Reformulação completa da camada visual de entrada do Side Panel com a metáfora de uma mesa de trabalho clean, fluida e acolhedora, com relevo 3D, dot-grid de estúdio técnico e padronização do Design System em todos os módulos.
- **Entregáveis:**
  - 4 cartões táteis de acesso direto aos modos: **Módulo PDF**, **Módulo LGPD / Privacidade**, **Módulo Imagens** e **Módulo Conversor**.
  - Microcopy minimalista, sem prolixidade e com zero clichês de IA.
  - Implementação rigorosa dos 4 estados de tela (*empty, loading, success, error*) para a navegação central.
  - Transições fluidas e responsivas para qualquer largura de Side Panel.
- **Critério de Aceite:** Carga instantânea, navegação intuitiva em até 1 clique para seleção de modo, conformidade total com o veto a clichês de IA de [02-visio-frontend.md](../agents/02-visio-frontend.md).

---

### PR09 (Planejada): Bancada de PDF Tátil (Organização Visual & Compressão)
- **Objetivo:** Manipulação interativa de documentos PDF sem sair do navegador.
- **Entregáveis:**
  - Grade visual de miniaturas de páginas (*thumbnails*) geradas localmente via `PDF.js`.
  - Reordenação de páginas por arrastar e soltar (*drag & drop*).
  - Exclusão seletiva e rotação de páginas com feedback imediato.
  - Motor de compressão client-side com estimativa de tamanho final para portais governamentais/corporativos (e-CAC, tribunais, ERPs).
- **Critério de Aceite:** Geração do novo PDF via `pdf-lib` 100% local, sem vazamento de memória e com tempo de resposta responsivo para arquivos de até 50MB.

---

### PR10 (Planejada): Conversor Multiformato Universal Local
- **Objetivo:** Solução definitiva para incompatibilidades de formato em rotinas administrativas.
- **Entregáveis:**
  - **Imagens:** Conversão bidirecional entre WEBP, PNG, JPG e AVIF via Canvas/OffscreenCanvas.
  - **Áudio:** Conversão de áudios de WhatsApp e gravações corporativas (`.ogg`, `.opus`, `.m4a`) para MP3 / WAV utilizando Web Audio API nativa.
  - **Documentos & Dados:** Conversor rápido de CSV ⇄ JSON ⇄ visualização tabular limpa para clipboard.
- **Critério de Aceite:** 0 requisições externas, processamento via Web Workers sem congelamento de interface.

---

### PR11 (Planejada): Editor Ágil de Imagens para Documentos
- **Objetivo:** Ajuste e preparo rápido de comprovantes, recibos e documentos fotográficos (RG/CNH).
- **Entregáveis:**
  - Recorte inteligente (Crop com proporções predefinidas: A4, 16:9, documento).
  - Filtros documentais para aumento de contraste, brilho e conversão P&B (transformar fotos de celular em scans legíveis).
  - Endireitamento, rotação de 90° e aplicação de tarja de privacidade opaca sobre campos sensíveis de fotos.
- **Critério de Aceite:** Renderização fluida, exportação local em alta resolução e revogação imediata de Blobs da memória.

---

### PR12 (Planejada): Central LGPD & Higienização Avançada de Dados
- **Objetivo:** Proteção e descarte de dados pessoais em documentos administrativos antes do compartilhamento.
- **Entregáveis:**
  - Tarja preta definitiva (*true redaction* que elimina o texto vetorial do PDF, não apenas adiciona um elemento gráfico por cima).
  - Dicionários determinísticos para dados brasileiros (CPF, CNPJ, dados bancários, chaves PIX, endereços, e-mails e telefones).
  - Limpeza automática de metadados invisíveis (GPS de imagens, autores, datas de criação).
- **Critério de Aceite:** Auditoria estrita com parecer vinculante do LEX garantindo conformidade com a LGPD e descarte determinístico de memória.

---

### Camada Futura: RAG Local Autônomo (`.antigravity/rag/`)
- **Status:** `HYPOTHESIS_OR_PROPOSAL` (A ser acionada após maturidade da bancada de produto).
- **Objetivo:** Indexador determinístico 100% offline para consulta rápida de ADRs e regras pelo REX e OKAMI.

