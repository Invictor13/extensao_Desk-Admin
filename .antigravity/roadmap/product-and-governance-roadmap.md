# Roadmap de Produto e Governança — Desk-Admin

- **Classe Epistêmica:** `APPROVED_DECISION` (Fases Concluídas PR00–PR10.2; PR11, PR12, PR13 e PR14 Aprovadas no Backlog Oficial por Victor)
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
| **Fase 8 — A Nova "Mesa de Trabalho" & Redesenho de Navegação (`PR08`)** | Reformulação completa da camada visual de entrada com Mesa de Trabalho 3D tátil (textura dot-grid, cartões táteis com badges, física mecânica de clique), eliminação da barra de abas e padronização do Design System em todos os módulos. | Implementado em `src/sidepanel/` | **CONCLUÍDA** |
| **Fase 9 — Bancada de PDF Tátil & Layout de Alta Densidade (`PR09`)** | Bancada visual completa de PDF, ciclo de vida de 3 fases no Modal de Exportação, Lupa de visualização ampliada Full-HD fit-to-screen e novo Rodapé em 2 colunas com layout proposto por Victor. | Implementado em `src/sidepanel/` | **CONCLUÍDA** |
| **Fase 10 — Suíte Definitiva do Editor de PDF & Estabilidade (`PR10`, `PR10.1` e `PR10.2`)** | Implementação de Guarda de Não-Inflação (No-Bloat Guarantee) na compactação, saneamento total de telas em branco, extração seletiva (`✂️ Extrair`), carimbos corporativos (`🔖 Carimbo / Pág.`), hotfix de boot PR 10.1 e refinamento ergonômico clean PR 10.2. | Implementado em `src/` | **CONCLUÍDA** |
| **Fase 11 — Conversor Multiformato Universal Local (`PR11`, `PR11.1` e `PR11.2`)** | Motor de conversão de áudios de WhatsApp (`.ogg`/`.opus`/`.m4a` ➔ WAV 16-bit PCM via Web Audio API) com mini-player nativo, motor de vídeo com extração de áudio, snapshot HD e transcodificação WebM, consolidação de imagens em PDF e cross-format PNG/JPG/WebP/AVIF via Canvas, conversor tabular CSV ⇄ JSON, e saneamento ergonômico clean PR 11.2 (anti-clichê de IA). | Implementado em `src/` | **CONCLUÍDA / EM HOMOLOGAÇÃO** |
| **Legado Depreciado — Modo Imagens Isolado** | Antigo módulo de imagens (rotação 90° e scan P&B). **Decisão de Victor (2026-11-11):** Descontinuado e substituído integralmente pelo novo Compactador Multimídia (PR12). | A ser extirpado na PR12 | **DEPRECIADO / REMOÇÃO NO BACKLOG** |

---

## 2. Próximas Etapas no Backlog Oficial (`APPROVED_DECISION` por Determinação de Victor)

> **Nota de Governança:** Conforme determinação estratégica de **Victor** em 2026-11-11, o backlog foi reordenado com prioridades objetivas de valor prático:
> 1. Extirpação completa do antigo "Modo Imagens" e implementação do **Compactador Multimídia Local** (fotos, vídeos, imagens e áudios).
> 2. Reformulação total da **Bancada LGPD**, que passa a adotar a arquitetura visual de excelência (Bancada PDF e Conversor Multiformato) e um motor DLP expandido para sanar o déficit crítico de anonimização identificado por Victor.

### Diagnóstico de Mercado e Diretriz Estratégica (Mesa de Trabalho Sóbria)
O usuário corporativo (RH, compras, faturamento, administrativo) necessita de uma **mesa de trabalho digital** tátil, ágil e visualmente limpa no Chrome Side Panel. Veto total a excesso de texto, adornos teatrais e clichês de IA. Cada módulo opera 100% client-side, eliminando riscos de vazamento de dados (LGPD) e superando as limitações e custos de plataformas online de terceiros.

---

### PR12 (Prioritária no Backlog): Módulo Compactador Multimídia Local (Fotos, Vídeos, Imagens e Áudios)
- **Status:** `APPROVED_DECISION` (Aprovada por determinação de Victor — substitui e extirpa completamente o antigo Modo Imagens)
- **Objetivo:** Compactação e redução drástica e inteligente de peso de arquivos de mídia corporativa (fotos pesadas de celulares/câmeras, vídeos de reuniões/vistorias e áudios longos de WhatsApp), viabilizando o envio por e-mail (limites de 10 MB / 25 MB) e uploads em portais administrativos (e-CAC, PJe, SEI, sistemas de RH e chamados), 100% client-side sem dependência de serviços externos.
- **Entregáveis Técnicos & Funcionais:**
  - **1. Compactação de Fotos & Imagens:** Redução dimensional proporcional inteligente (ex.: 4K/Full-HD para HD/Web) e controle de compressão via Canvas/OffscreenCanvas (JPEG/WebP) com calibração visual que preserva textos e carimbos de documentos digitalizados sem estouro de tamanho.
  - **2. Compactação de Vídeos:** Redução de resolução, framerate e bitrate de vídeos corporativos (`.mp4`, `.webm`, `.mov`) utilizando APIs nativas do navegador (WebCodecs / MediaStream Recording / Canvas pipeline) sem dependência de servidores externos.
  - **3. Compactação de Áudios:** Redução de taxa de amostragem (downsampling para 16kHz/22kHz) e transcodificação compacta de áudios de reuniões e WhatsApp via Web Audio API nativa.
  - **4. Presets Administrativos Táteis:** Botões diretos com metas claras: `"Limite para E-mail (10 MB / 25 MB)"`, `"Portais Públicos (e-CAC / PJe / SEI - 5 MB / 10 MB)"`, `"WhatsApp Web Ultra-Leve"`.
  - **5. Arquitetura Visual no Padrão PR 11.2:** Layout de Alta Densidade em 2 Colunas (Palco com player/preview ao vivo + Estação de Controle com Presets Táteis em cards/pills), cabeçalho simétrico centralizado `[← Mesa]`, barra de progresso determinística e estimativa comparativa antes do download (`Original ➔ Reduzido (-XX%)`).
  - **6. Remoção do Módulo Imagens:** Exclusão limpa de `ImageToolsController`, painel HTML legado e substituição do cartão na Mesa de Trabalho 3D por `Compactador Multimídia`.
- **Critério de Aceite:** Processamento 100% local, barra de progresso determinística, sem congelamento da UI (Web Workers/WebCodecs), integridade preservada e redução real comprovada sem geração de arquivos maiores.

---

### PR13 (Prioritária no Backlog): Nova Bancada LGPD & Higienização Avançada de Dados (Redesign Pro & Motor DLP)
- **Status:** `APPROVED_DECISION` (Promovida e Aprovada por determinação de Victor com base em auditoria de e-mail corporativo)
- **Objetivo:** Reformulação total do módulo LGPD. Eliminação da interface atual (desordenada, crua e misturada com ferramentas genéricas de texto) e substituição por uma bancada de alta densidade no mesmo padrão arquitetural do Módulo PDF e do Conversor Multiformato, acoplada a um motor DLP (Data Loss Prevention) heurístico e contextual robusto, capaz de anonimizar integralmente e-mails e documentos administrativos complexos.
- **Déficit Auditado por Victor (Evidência Empírica do E-mail Fictício):**
  - O motor legado (`redactor.js`) continha apenas 5 regexes isolados (CPF, CNPJ, E-mail, Telefone e RG) e falhou criticamente na proteção de dados pessoais fundamentais:
    1. **Nome de Titulares** (`Nome: Okami Ladislau Viana` permaneceu exposto).
    2. **Datas Pessoais / Nascimento** (`Data de nascimento: 12/04/1999` permaneceu exposta).
    3. **Endereços Completos / Logradouros** (`Endereço: Rua das Flores, 123, Centro, Volta Redonda/RJ` permaneceu exposto).
    4. **Senhas de Acesso e Credenciais** (`Senha de acesso: Carlos@123456` permaneceu exposta).
    5. **Salários e Remunerações** (`Salário: R$ 7.850,00` permaneceu exposto).
    6. **Dados Bancários / Agência e Conta** (`Dados bancários: Banco 001, Agência 1234, Conta 56789-0` permaneceram expostos).
    7. **Quebra de Links Markdown / HTML** (`[email](mailto:email)` gerou duplicação defeituosa `[[EMAIL_OMITIDO]](mailto:[EMAIL_OMITIDO])`).
- **Entregáveis Técnicos & Funcionais:**
  - **1. Motor DLP Expandido & Heurística Contextual:**
    - Reconhecimento contextual por rótulo de campos (`Nome:`, `Titular:`, `Cliente:`, `Colaborador:`, `Atenciosamente,` + padrões de nomes próprios).
    - Reconhecimento de datas civis e de nascimento (`Data de nascimento:`, `Nascimento:`, `DD/MM/AAAA`).
    - Reconhecimento de endereços completos (Rua, Av, Travessa, Bairro, Centro, Cidade/UF, CEPs).
    - Reconhecimento de credenciais e senhas corporativas (`Senha:`, `Senha de acesso:`, `PIN:`, `Token:`).
    - Reconhecimento financeiro (valores monetários em `R$`, salários, contracheques).
    - Reconhecimento bancário (Banco, Agência, Conta Corrente, chaves PIX, cartões de crédito).
    - Tratamento correto de links em Markdown e URLs para anonimização sem quebra de sintaxe.
  - **2. Arquitetura Visual de Alta Densidade (Padrão Bancada PDF / Conversor):**
    - Cabeçalho limpo com `[← Mesa]` e `Bancada LGPD & Higienização` centralizado no grid `1fr auto 1fr`.
    - Dropzone tátil limpo com suporte a colagem direta de e-mails, textos, `.txt`, `.csv`, `.json`, logs e relatórios.
    - **Layout em 2 Colunas:**
      - **Coluna 1 (Palco & Visualizador Dinâmico):** Visualizador comparativo com alternância `Original` vs. `Anonimizado`, realce visual em cores sólidas ou tarjas nas entidades detectadas, e contador dinâmico de expurgos.
      - **Coluna 2 (Estação de Controle):** Presets táteis (`"Anonimização Cadastral Total"`, `"Proteção Financeira & Salarial"`, `"Expurgo de Senhas & Contatos"`), seletor de tipo de máscara (`[OMITIDO]`, Tarja Preta `██████`, Asteriscos `••••••` ou `[CONFIDENCIAL]`), pílulas de ativação por categoria e painel de conformidade e auditoria (LEX).
  - **3. Higienização e Descarte de Código Não-LGPD:**
    - Expurgo dos botões genéricos de texto (MAIÚSCULAS/minúsculas) que poluiam a bancada e foco estrito em conformidade, segurança de dados e privacidade.
- **Critério de Aceite:** 100% dos dados pessoais do caso teste de Victor anonimizados com sucesso, processamento 100% offline no dispositivo, parecer vinculante do LEX e ergonomia homologada pelo VISIO.

---

### PR14 (Planejada): RAG Local Autônomo (`.antigravity/rag/`)
- **Status:** `APPROVED_DECISION` (Formalizada no backlog oficial por determinação de Victor)
- **Objetivo:** Motor de busca semântica e indexador determinístico 100% offline para consulta instantânea da base documental, regras de compliance, catálogo de PRs e ADRs por OKAMI, REX e Victor.
- **Entregáveis:**
  - Indexador offline determinístico de arquivos markdown e especificações em `.antigravity/`.
  - Mecanismo local de busca e recuperação de contexto por similaridade/relevância sem envio de texto para APIs externas.
  - Interface de consulta integrada ao Side Panel ou CLI local.
- **Critério de Aceite:** 0 telemetria ou requisições externas, respeito à política DLP ([indexing-and-dlp-policy.md](../rag/indexing-and-dlp-policy.md)), exclusão padrão de transcripts e tempo de resposta sub-segundo.

