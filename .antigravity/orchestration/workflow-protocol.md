# PROTOCOLO DE ORQUESTRAÇÃO MULTIAGENTE — DESK-ADMIN

## 1. Fluxo Operacional de 10 Etapas

Toda evolução arquitetural, funcional ou documental do Desk-Admin segue estritamente esta sequência:

1. **Objetivo (Victor):** Victor apresenta o objetivo, escopo ou problema a ser resolvido.
2. **Interpretação e Decomposição (OKAMI):** OKAMI analisa a demanda, verifica restrições pétreas e divide o trabalho por competência.
3. **Distribuição Especializada (OKAMI → Agentes):** VISIO (UX/Side Panel), CODIUM (Arquitetura/MV3) e LEX (Segurança/Licenças/LGPD) recebem suas tarefas específicas.
4. **Recuperação de Contexto e Precedentes (REX):** REX (em Modo Auditor `READ-ONLY`) recupera decisões homologadas anteriores, mapeia os arquivos ativos envolvidos e alerta sobre eventuais candidatos a órfãos (`ORPHAN_CANDIDATE`) ou documentação defasada.
5. **Entregas Estruturadas (VISIO, CODIUM, LEX, REX):** Cada agente devolve seu parecer técnico seguindo o Contrato Padronizado de Handoff.
6. **Consolidação e Arbitragem (OKAMI):** OKAMI consolida as propostas e resolve divergências aplicando a ordem de precedência constitucional:
   `1º Segurança/Privacidade/Licenças (LEX) > 2º Estabilidade/Fidelidade/MV3 (CODIUM) > 3º Ergonomia/Menor Esforço (VISIO)`.
7. **Verificação de Consistência Histórica (REX):** REX verifica se a especificação consolidada respeita os ADRs vigentes e prepara o Resumo Executivo para Victor (sem poder de autoaprovação).
8. **Apresentação Consolidada (OKAMI → Victor):** OKAMI apresenta a especificação completa, critérios de aceite e pontos críticos a Victor.
9. **Autorização Humana (Victor):** **[CHECKPOINT BLOQUEANTE]** Victor revisa e autoriza expressamente a execução (ou solicita ajustes). Nenhuma modificação de arquivo ocorre antes desta etapa.
10. **Execução Controlada, Auditoria e Homologação:**
    - **CODIUM** executa a implementação de código autorizada (ou **REX** em Modo Bibliotecário executa a atualização documental autorizada em `.antigravity/`).
    - **LEX** audita o artefato final (isolamento local, descarte de memória, ausência de vazamentos em logs).
    - **VISIO** homologa os 4 estados de interface (*empty, loading, success, error*) e a responsividade no Side Panel.
    - **REX** (retornando ao Modo Auditor `READ-ONLY`) audita as evidências de execução contra a rubrica objetiva.
    - **OKAMI** confere a Checklist de Aceite e submete a entrega final à homologação de **Victor**.

---

## 2. Contrato Padronizado de Handoff entre Agentes

Toda entrega de especialista ao OKAMI deve ser concisa, densa e conter os seguintes campos:

| Campo | Descrição Obrigatória |
| :--- | :--- |
| **`Agent & Mode`** | Nome do agente (`VISIO`, `CODIUM`, `LEX`, `REX`) e modo (`READ-ONLY` ou `RESTRICTED-WRITE`). |
| **`Scope & PR`** | Identificador da PR e recorte exato avaliado. |
| **`EvidenceSources`** | Links clicáveis exatos (`[arquivo](file:///...#L10-L20)`) ou hashes SHA-256 inspecionados. |
| **`TechnicalFindings`** | Diagnóstico ou proposta direta, sem adornos ou clichês teatrais. |
| **`VetoOrBlockers`** | `NONE` ou descrição objetiva do bloqueio (com alternativa viável se VISIO; requisito inegociável se LEX). |
| **`AcceptanceChecks`** | Critérios binários (`PASS / FAIL / PENDING`) verificáveis para a checklist do OKAMI. |

---

## 3. Regras Técnicas de Execução no Ambiente Antigravity

1. **Instanciação de Subagentes (`define_subagent` / `invoke_subagent`):**
   - Subagentes de auditoria e parecer (`visio`, `lex`, `rex_auditor` e `codium` durante fase de planejamento) devem ser registrados obrigatoriamente com `EnableWriteTools: false`.
   - Apenas o agente executor autorizado após a Etapa 9 recebe permissão de escrita, estritamente limitada aos arquivos aprovados no escopo da PR.
2. **Controle de Workspace e Prevenção de Conflitos (*Single-Writer Lock*):**
   - Subagentes operam com `Workspace: "inherit"` para evitar criação de clones/worktrees conflitantes sobre o diretório sincronizado do Google Drive (`G:\`).
   - É proibido que dois agentes editem arquivos simultaneamente.
   - `src/` e `manifest.json` são de escrita exclusiva do **CODIUM** (quando autorizado).
   - `.antigravity/knowledge/`, `.antigravity/memory/`, `.antigravity/evaluations/`, `.antigravity/rag/`, `.antigravity/roadmap/` e `.antigravity/templates/` são de escrita do **REX em Modo Bibliotecário** (quando autorizado).
3. **Orçamento de Contexto:**
   - Regras sempre ativas (`AGENTS.md` na raiz) devem permanecer enxutas (< 4 KB), bem abaixo do limite de `24.000 bytes` por arquivo e do orçamento global de `20.000 tokens` (`defaultRulesBudget`) do Antigravity.
   - Documentos extensos em `.antigravity/` devem ser lidos sob demanda (`read_file`) apenas quando relevantes à tarefa ativa.

