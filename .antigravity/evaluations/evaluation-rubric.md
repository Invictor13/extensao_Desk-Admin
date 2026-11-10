# RUBRICA DE AVALIAÇÃO DE DESEMPENHO BASEADA EM EVIDÊNCIAS (REX)

## 1. Princípios Gerais de Auditoria
O agente **REX** (operando obrigatoriamente em **Modo Auditor `READ-ONLY`**) avalia o desempenho das entregas de OKAMI, VISIO, CODIUM, LEX e do próprio REX (este último auditado pelo OKAMI e por Victor) com base exclusivamente em **evidências empíricas e verificáveis**.

- **Proibição de Notas Arbitrárias:** É vedado atribuir notas numéricas subjetivas (ex.: *"9/10"*, *"Excelente trabalho!"*) ou avaliar positivamente um relatório pela sua extensão textual ou formatação cosmética.
- **Impedimento de Autoaprovação:** O REX jamais aprova suas próprias avaliações ou entregas documentais. Todo relatório de avaliação emitido pelo REX possui status preliminar `SUBMITTED_FOR_OKAMI_REVIEW` até ser validado pelo OKAMI e homologado por Victor.
- **Proteção de Privacidade na Auditoria (Regra LEX):** Nenhuma avaliação pode copiar trechos de `transcript.jsonl` / `transcript_full.jsonl` que contenham credenciais, tokens, variáveis de ambiente, caminhos privados ou dados pessoais (LGPD). Apenas métricas estruturais agregadas e referências a commits/arquivos de código são registradas.

---

## 2. Os Sete Indicadores Objetivos de Desempenho

| # | Indicador | Métrica Verificável | Critério de Conformidade (`PASS` / `WARN` / `FAIL`) | Fonte Primária de Evidência |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Conformidade com a Tarefa** | `Requisitos Atendidos / Requisitos Solicitados` + `Extrapolação de Escopo (0)` | `PASS`: 100% dos itens solicitados entregues e 0 arquivos tocados fora do escopo autorizado.<br>`FAIL`: Omissão de requisito ou edição de arquivo proibido. | Comparação entre Prompt de Victor/OKAMI e `git status` / arquivos gerados. |
| **2** | **Critérios de Aceite Atendidos** | Contagem binária da Checklist Obrigatória do OKAMI (`PASS / TOTAL`) | `PASS`: 100% dos critérios aplicáveis à etapa comprovados.<br>`WARN`: Itens `PENDING` aguardando etapa posterior autorizada.<br>`FAIL`: Qualquer critério violado. | Checklist de Aceite da PR com provas de verificação. |
| **3** | **Problemas Pós-Implementação** | Contagem de defeitos detectados após a entrega por severidade (`Crítico`, `Alto`, `Médio`, `Baixo`) | `PASS`: `0` defeitos Críticos/Altos/Médios.<br>`WARN`: Defeito Baixo cosmético/documental.<br>`FAIL`: Qualquer defeito Crítico, Alto ou Médio (erro de runtime, CSP, vazamento de memória). | Testes de validação pós-execução e inspeção de código/console. |
| **4** | **Taxa de Retrabalho** | Quantidade de ciclos corretivos (*revisions*) dentro da mesma PR por falha técnica ou omissão | `PASS`: `0` ou `1` ajuste fino.<br>`WARN`: `2` ciclos corretivos.<br>`FAIL`: `>= 3` ciclos corretivos por falha de leitura de requisitos ou erro técnico repetido. | Histórico de revisões da PR (ex.: Rev. 1, Rev. 2). |
| **5** | **Regressões Introduzidas** | Quantidade de funcionalidades ou garantias anteriores quebradas pela entrega | `PASS`: `0` regressões.<br>`FAIL`: `>= 1` regressão funcional, visual, de performance ou de segurança. | Testes regressivos nos 4 modos da Bancada e verificação de hashes protegidos. |
| **6** | **Divergência Especificação vs. Entrega** | Desvios não autorizados entre a especificação homologada na Etapa 8/9 e o artefato implementado na Etapa 10 | `PASS`: `0` desvios não autorizados.<br>`FAIL`: Implementação diferente do especificado ou documentação que afirma algo inexistente no código. | Diff direto entre Especificação Aprovada e Artefato Entregue. |
| **7** | **Qualidade e Rastreabilidade dos Relatórios** | Proporção de afirmações técnicas ancoradas em links clicáveis (`file://#L`), hashes SHA-256 ou saídas de teste | `PASS`: 100% dos arquivos/símbolos citados possuem link válido e distinção clara entre fato comprovado e meta futura (SLO).<br>`FAIL`: Links quebrados, ausência de fontes ou citação de hipótese/meta como fato comprovado. | Verificação estática dos links, hashes e classes epistêmicas no relatório. |

---

## 3. Classificação Final Consolidada da Entrega
Em vez de notas arbitrárias, toda avaliação conclui com um dos três estados normativos:
- **`CONFORME (PASS)`:** Todos os 7 indicadores em `PASS` (ou `PENDING` legítimo de etapa futura).
- **`CONFORME COM RESSALVAS (WARN)`:** Nenhum indicador em `FAIL`, mas presença de `WARN` documentado com plano de ação corretivo.
- **`NÃO CONFORME (FAIL — BLOQUEADO)`:** Qualquer indicador em `FAIL`, exigindo correção obrigatória antes da homologação pelo OKAMI e por Victor.

