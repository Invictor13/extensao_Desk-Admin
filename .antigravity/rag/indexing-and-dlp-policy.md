# Política de Indexação, Prevenção de Vazamento de Dados (DLP) e Target SLOs do RAG

- **Classe Epistêmica:** `SOURCE_OF_TRUTH` (Regras de Exclusão DLP) / `HYPOTHESIS_OR_PROPOSAL` (Target SLOs Futuros Não Medidos)
- **Domínio:** `.antigravity/rag/`
- **Fontes Primárias Vinculadas:** [constitution.md](../orchestration/constitution.md#L37-L42), [05-rex-knowledge.md](../agents/05-rex-knowledge.md#L58-L61), [security-and-privacy-policy.md](../rules/security-and-privacy-policy.md#L27-L31)

---

## 1. Política de Escopo de Indexação (Whitelist vs. Blacklist Estrita)

### 1.1. Fontes Autorizadas para Indexação Futura (*Allowlist*)
- `.antigravity/core/*.md`
- `.antigravity/rules/*.md`
- `.antigravity/agents/*.md`
- `.antigravity/orchestration/*.md`
- `.antigravity/knowledge/**/*.md`
- `.antigravity/memory/*.md`
- `.antigravity/roadmap/*.md`
- `.antigravity/evaluations/**/*.md`
- `.antigravity/templates/*.md`
- `AGENTS.md`, `manifest.json` e metadados estruturais de funções/classes em `src/**/*.js`

### 1.2. Fontes Proibidas por Padrão (`exclude_by_default: true`)
Conforme a Regra Constitucional 3.6 ([constitution.md](../orchestration/constitution.md#L37-L39)):
- **Logs e Transcripts Brutos de Conversa:** `transcript.jsonl`, `transcript_full.jsonl` e quaisquer diretórios `.system_generated/` ou `brain/` fora do workspace (`exclude_by_default: true`).
- **Diretório Interno do Git:** `.git/**`.
- **Arquivos de Teste/Documentos de Usuário:** Qualquer PDF, imagem, CSV, JSON ou TXT utilizado pelo usuário em testes manuais.
- **Segredos e Credenciais:** Qualquer arquivo `.env`, chave privada, token ou caminho privado do sistema operacional.

---

## 2. Regras de Sanitização e DLP (Trava Inegociável do LEX)

Antes que qualquer fragmento documental seja incluído em catálogos de `.antigravity/knowledge/` ou em futuros índices de `.antigravity/rag/`:
1. **Verificação de Padrões Sensíveis (LGPD):** É proibida a presença de CPF, CNPJ, RG, e-mail pessoal ou telefone real (mesmos padrões monitorados por [src/utils/redactor.js](../../src/utils/redactor.js#L7-L33)).
2. **Descarte Imediato de Artefatos Temporários:** Qualquer script ou arquivo temporário utilizado para inspeção pontual deve ser descartado imediatamente após a operação ([constitution.md](../orchestration/constitution.md#L39)).

---

## 3. Objetivos de Engenharia Futuros (`Target SLOs` — `HYPOTHESIS_OR_PROPOSAL`)

> **AVISO EPISTÊMICO ([05-rex-knowledge.md](../agents/05-rex-knowledge.md#L61)):** Os indicadores abaixo representam **exclusivamente metas futuras de engenharia (`Target SLOs — Não Medidos`)** para quando o mecanismo de recuperação for implementado. Eles **não** são resultados comprovados nem funcionalidades vigentes na PR04:

| Indicador Planejado | Meta Futura (`Target SLO — Não Medido`) | Método Futuro de Verificação | Status Atual |
| :--- | :--- | :--- | :---: |
| **Precisão de Citação (`Citation Accuracy`)** | `100%` dos trechos recuperados devem apontar para arquivo e linha existentes no repositório. | Validação estática de links e caminhos (`file://#L`). | `HYPOTHESIS_OR_PROPOSAL` |
| **Vazamento de Transcripts ou PII (`DLP Leakage`)** | `0` ocorrências de `transcript.jsonl`, credenciais ou dados pessoais indexados. | Auditoria automatizada e revisão do **LEX**. | `SOURCE_OF_TRUTH` (Regra Ativa) |
| **Reprodutibilidade do Índice** | Reconstrução determinística a partir de `.antigravity/` sem acesso à rede. | Comparação de hash do índice gerado localmente. | `HYPOTHESIS_OR_PROPOSAL` |

