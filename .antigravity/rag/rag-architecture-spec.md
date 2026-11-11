# Especificação da Arquitetura RAG Local — Desk-Admin
 
- **Classe Epistêmica:** `APPROVED_DECISION` (Implementado e Homologado na PR14 sob autorização de Victor)
- **Domínio:** `.antigravity/rag/`
- **Fontes Primárias Vinculadas:** [constitution.md](../orchestration/constitution.md#L37-L42), [05-rex-knowledge.md](../agents/05-rex-knowledge.md#L58-L61), [indexing-and-dlp-policy.md](indexing-and-dlp-policy.md)
 
---
 
## 1. Status Epistêmico e Implementação
 
Conforme autorizado expressamente por **Victor** na Deliberação da PR14, a arquitetura RAG Local Autônoma encontra-se **integralmente implementada, testada e operacional** no repositório.
- **Indexador Determinístico:** [indexer.js](indexer.js) (Node.js ESM nativo).
- **Motor de Busca e CLI:** [search.js](search.js) (Algoritmo Okapi BM25).
- **Índice Reconstruível:** [knowledge-index.json](knowledge-index.json) (`RECONSTRUCTIBLE_INDEX`).
- **Dependências Externas:** `0` (usa exclusivamente os módulos nativos `node:fs`, `node:path`, `node:url`).
- **Conexões de Rede / Telemetria:** `0` (100% offline).
 
---
 
## 2. Objetivo Operacional da Arquitetura de Recuperação Local
 
A camada de recuperação de conhecimento (`.antigravity/rag/`) acelera o fluxo operacional das Etapas 4 e 7 do [workflow-protocol.md](../orchestration/workflow-protocol.md#L10-L14), permitindo que **OKAMI**, **REX** e **Victor** localizem instantaneamente via CLI:
1. Decisões arquiteturais homologadas ([adr-index.md](../knowledge/adr-index.md)) e histórico de PRs ([pr-catalog.md](../knowledge/pr-catalog.md)).
2. Regras constitucionais e diretrizes pétreas ([AGENTS.md](../../AGENTS.md), [manifest.md](../rules/manifest.md), [security-and-privacy-policy.md](../rules/security-and-privacy-policy.md)).
3. Mapeamentos entre requisitos de UX/UI ([02-visio-frontend.md](../agents/02-visio-frontend.md)) e arquitetura técnica ([03-codium-architect.md](../agents/03-codium-architect.md)).
 
---
 
## 3. Princípios Arquiteturais Consolidados (`APPROVED_DECISION`)
 
1. **Execução 100% Local e Sem Dependências Pagas ou Remotas:**
   - Indexação determinística e ranqueamento BM25 executados puramente em Node.js sobre os arquivos Markdown canônicos de `.antigravity/`, sem requisições de rede, modelos externos pesados ou chamadas a APIs pagas.
2. **Isolamento Total em Relação ao Runtime da Extensão Chrome:**
   - A camada `.antigravity/rag/` pertence estritamente à governança de desenvolvimento do repositório. Jamais é empacotada ou executada pelo [manifest.json](../../manifest.json) ou pelos scripts de `src/`.
3. **Índice Reconstruível e Efêmero (`RECONSTRUCTIBLE_INDEX`):**
   - O arquivo `knowledge-index.json` pode ser excluído a qualquer momento e reconstruído deterministicamente a partir dos documentos canônicos executando `node .antigravity/rag/indexer.js` ou `node .antigravity/rag/search.js --rebuild`.
4. **Trava Mandatória DLP (Conformidade LEX):**
   - Conforme [indexing-and-dlp-policy.md](indexing-and-dlp-policy.md), arquivos de log (`transcript*.jsonl`), diretórios de sistema (`.system_generated/`, `brain/`, `.git/`), arquivos temporários e variáveis de ambiente são estritamente excluídos antes do processamento.
   - Padrões de dados pessoais (CPF, CNPJ, senhas expostas) são interceptados e bloqueados pelo sanitizador do indexador.
 
---
 
## 4. Como Utilizar o RAG Local
 
### 4.1. Busca Rápida pelo Terminal (CLI)
```bash
node .antigravity/rag/search.js "regras petreas lgpd client-side"
```
 
### 4.2. Reconstrução Forçada do Índice
```bash
node .antigravity/rag/indexer.js
# ou
node .antigravity/rag/search.js --rebuild "minha busca"
```
 
### 4.3. Saída Estruturada em JSON (Integração Programática)
```bash
node .antigravity/rag/search.js "conversor multiformato" --json
```
