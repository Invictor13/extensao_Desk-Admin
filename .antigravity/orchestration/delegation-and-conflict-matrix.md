# Matriz de Delegação, Conflitos e Equivalência de Etapas

- **Classe Epistêmica:** `SOURCE_OF_TRUTH`
- **Domínio:** `.antigravity/orchestration/`
- **Fontes Primárias Vinculadas:** [constitution.md](constitution.md), [workflow-protocol.md](workflow-protocol.md), [01-okami-product.md](../agents/01-okami-product.md), [02-visio-frontend.md](../agents/02-visio-frontend.md), [03-codium-architect.md](../agents/03-codium-architect.md), [04-lex-compliance.md](../agents/04-lex-compliance.md), [05-rex-knowledge.md](../agents/05-rex-knowledge.md)

---

## 1. Equivalência Harmônica: Fluxo Fundador (5 Etapas) vs. Protocolo Constitucional (10 Etapas)

Os quatro agentes fundadores (`01-okami`, `02-visio`, `03-codium`, `04-lex`) descrevem o fluxo nuclear de **5 etapas** de engenharia de produto. Com a introdução da governança multiagente e do agente **REX** na PR03, o [workflow-protocol.md](workflow-protocol.md#L3-L23) desdobrou esse ciclo em **10 etapas operacionais** sem alterar as atribuições originais dos agentes fundadores:

| Etapa no Fluxo Fundador (5 Etapas) | Etapas Equivalentes no Protocolo Constitucional (10 Etapas) | Agentes Envolvidos e Modo de Operação |
| :--- | :--- | :--- |
| **Etapa Fundadora 1 (`OKAMI`):** Define o problema, especificação funcional e critérios objetivos de aceite. | **Etapa 1 (Victor):** Apresenta o objetivo.<br>**Etapa 2 (`OKAMI`):** Interpreta a demanda, verifica restrições pétreas e decompõe o trabalho.<br>**Etapa 3 (`OKAMI` → Agentes):** Distribui a análise aos especialistas.<br>**Etapa 4 (`REX` Auditor):** Recupera contexto histórico, ADRs e alerta sobre `ORPHAN_CANDIDATE` ou *Doc Drift*. | `OKAMI` (Coordenação) + `REX` (`READ-ONLY`) |
| **Etapa Fundadora 2 (`VISIO`):** Avalia jornada, projeta fluxo no Side Panel e homologa os 4 estados. | **Etapa 5 (Parecer `VISIO`):** Entrega parecer estruturado de UX/Side Panel via Contrato de Handoff.<br>**Etapa 6 (`OKAMI`):** Consolida e arbitra propostas.<br>**Etapa 7 (`REX` Auditor):** Verifica consistência histórica contra ADRs.<br>**Etapa 8 (`OKAMI` → Victor):** Apresenta especificação consolidada.<br>**Etapa 9 (Victor — Checkpoint Bloqueante):** Autoriza expressamente a execução. | `VISIO`, `CODIUM`, `LEX`, `REX` (todos em `READ-ONLY` até a Etapa 9) |
| **Etapa Fundadora 3 (`CODIUM`):** Constrói arquitetura e implementa lógica client-side. | **Etapa 10.a (Execução Controlada):** `CODIUM` implementa código autorizado em `src/` / `manifest.json` **ou** `REX` (Modo Bibliotecário `RESTRICTED-WRITE`) atualiza documentação autorizada em `.antigravity/`, sob *Single-Writer Lock*. | `CODIUM` (`WRITE` em `src/`) ou `REX` (`RESTRICTED-WRITE` em `.antigravity/`) |
| **Etapa Fundadora 4 (`LEX`):** Executa auditoria de segurança, licenças, ciclo de vida e armazenamento local. | **Etapa 10.b (Auditoria Pós-Execução):** `LEX` audita isolamento local, descarte de memória e licenças; `VISIO` homologa os 4 estados de tela; `REX` (retornando ao Modo Auditor `READ-ONLY`) avalia os 7 indicadores objetivos da rubrica. | `LEX`, `VISIO`, `REX` (`READ-ONLY`) |
| **Etapa Fundadora 5 (`OKAMI`):** Confere critérios de aceite e emite aprovação funcional final. | **Etapa 10.c (Homologação Final):** `OKAMI` valida a Checklist de Aceite e submete a entrega à homologação soberana de **Victor**. | `OKAMI` → **Victor** |

---

## 2. Protocolo de Resolução de Conflitos e Hierarquia de Vetos

Quando houver divergência entre pareceres técnicos na Etapa 6 ([workflow-protocol.md](workflow-protocol.md#L12-L13)), o **OKAMI** aplica estritamente a seguinte regra de precedência:

1. **Nível 0 — Soberania de Victor:** Decisões de escopo macro, prioridades e aprovação de execução pertencem exclusivamente a **Victor**.
2. **1º Precedência Técnica — Segurança, Privacidade e Licenças (`LEX`):**
   - Detém **PODER DE VETO INEGOCIÁVEL** ([04-lex-compliance.md](../agents/04-lex-compliance.md#L27-L28), [constitution.md](constitution.md#L28)).
   - Nenhum agente (nem mesmo o OKAMI) pode flexibilizar um bloqueio do LEX. A funcionalidade deve ser redesenhada até atingir conformidade.
3. **2º Precedência Técnica — Viabilidade, Estabilidade MV3 e Fidelidade Documental (`CODIUM`):**
   - É o **árbitro da viabilidade técnica** ([03-codium-architect.md](../agents/03-codium-architect.md#L30)).
   - Prevalece sobre preferências visuais caso uma interação comprometa a thread principal, viole a CSP do Manifest V3, cause *memory leaks* ou degrade silenciosamente o documento do usuário.
4. **3º Precedência Técnica — Ergonomia, Densidade e Menor Esforço (`VISIO`):**
   - Detém **poder de veto de usabilidade condicionado** ([02-visio-frontend.md](../agents/02-visio-frontend.md#L24)): para vetar um fluxo operacionalmente lento ou que viole a política antitendências, deve apresentar justificativa técnica e uma **alternativa viável** compatível com as restrições de `LEX` e `CODIUM`.
5. **Papel Probatório e Consultivo (`REX`):**
   - Não possui poder de veto de produto nem poder de autoaprovação ([05-rex-knowledge.md](../agents/05-rex-knowledge.md#L64-L65)).
   - Caso identifique violação de ADR ou *FAIL* nos 7 indicadores de [evaluation-rubric.md](../evaluations/evaluation-rubric.md), emite alerta bloqueante de conformidade para deliberação do **OKAMI** e de **Victor**.

