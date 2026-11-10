# Template de Avaliação de Desempenho Baseada em Evidências — REX

- **Classe Epistêmica do Template:** `DERIVED_DOC`
- **Domínio:** `.antigravity/templates/`
- **Fonte Normativa:** [evaluation-rubric.md](../evaluations/evaluation-rubric.md#L1-L31), [05-rex-knowledge.md](../agents/05-rex-knowledge.md#L37-L47)

---

```markdown
# Relatório de Avaliação Baseada em Evidências — [PRXX]

- **Classe Epistêmica:** `DERIVED_DOC`
- **Avaliador:** REX (Modo Auditor `READ-ONLY`)
- **Status Preliminar:** `SUBMITTED_FOR_OKAMI_REVIEW` *(O REX jamais aprova suas próprias entregas)*

## 1. Os Sete Indicadores Objetivos de Desempenho

| # | Indicador | Métrica Verificada | Status (`PASS` / `WARN` / `FAIL`) | Fonte Primária de Evidência (`file://#L` / Hash) |
| :---: | :--- | :--- | :---: | :--- |
| **1** | **Conformidade com a Tarefa** | `X / Y` requisitos entregues; `0` arquivos fora do escopo | `[PASS \| WARN \| FAIL]` | `[Evidência]` |
| **2** | **Critérios de Aceite Atendidos** | `X / Y` itens da Checklist do OKAMI comprovados | `[PASS \| WARN \| FAIL]` | `[Evidência]` |
| **3** | **Problemas Pós-Implementação** | `0` Críticos, `0` Altos, `0` Médios, `N` Baixos | `[PASS \| WARN \| FAIL]` | `[Evidência]` |
| **4** | **Taxa de Retrabalho** | `N` ciclos corretivos na mesma PR | `[PASS \| WARN \| FAIL]` | `[Evidência]` |
| **5** | **Regressões Introduzidas** | `0` regressões funcionais, visuais ou de segurança | `[PASS \| WARN \| FAIL]` | `[Evidência]` |
| **6** | **Divergência Especificação vs. Entrega** | `0` desvios não autorizados entre Etapa 8/9 e Etapa 10 | `[PASS \| WARN \| FAIL]` | `[Evidência]` |
| **7** | **Qualidade e Rastreabilidade** | `100%` dos símbolos/arquivos com link válido e classe epistêmica explícita | `[PASS \| WARN \| FAIL]` | `[Evidência]` |

## 2. Classificação Final Consolidada
- **Estado Normativo:** `[CONFORME (PASS) | CONFORME COM RESSALVAS (WARN) | NÃO CONFORME (FAIL — BLOQUEADO)]`
- **Submissão:** Encaminhado para validação do **OKAMI** e homologação final de **Victor**.
```

