# Desk-Admin — Bancada Local de Produtividade Administrativa

O **Desk-Admin** (`v0.1.0`) é uma extensão para **Google Chrome (Manifest V3)** projetada como uma bancada de produtividade administrativa e manipulação documental **100% Client-Side**, operando diretamente no painel lateral do navegador (**Chrome Side Panel**).

Todo o processamento de documentos PDF, conversões de arquivos, higienização textual sob a ótica da LGPD e ajustes de imagens ocorre exclusivamente na memória local do navegador, sem envio de arquivos, textos ou telemetria para servidores externos.

---

## Sumário

1. [Proposta Operacional e Arquitetura de Estados](#1-proposta-operacional-e-arquitetura-de-estados)
2. [Os Quatro Módulos Atuais da Bancada](#2-os-quatro-módulos-atuais-da-bancada)
3. [Processamento Local, Memória e Limites das Garantias de Privacidade](#3-processamento-local-memória-e-limites-das-garantias-de-privacidade)
4. [Estrutura Real do Repositório](#4-estrutura-real-do-repositório)
5. [Instalação, Execução e Desenvolvimento](#5-instalação-execução-e-desenvolvimento)
6. [Dependências Locais e Licenças de Terceiros](#6-dependências-locais-e-licenças-de-terceiros)

---

## 1. Proposta Operacional e Arquitetura de Estados

Rotinas administrativas (faturamento, departamento pessoal, jurídico, financeiro e atendimento) exigem manipulações frequentes de documentos sensíveis — como excluir ou reordenar páginas de um PDF, comprimir um anexo para envio, converter lotes de imagens em PDF ou omitir dados pessoais (`CPF`, `CNPJ`, `RG`, `E-mail`, `Telefone`) de arquivos `TXT`, `CSV` e `JSON`.

O **Desk-Admin** elimina a necessidade de enviar documentos corporativos para ferramentas online de terceiros, concentrando quatro módulos independentes no **Chrome Side Panel** ([src/sidepanel/sidepanel.html](src/sidepanel/sidepanel.html)), coordenados pelo orquestrador ES Module [`DeskAdminOrchestrator`](src/sidepanel/main.js#L19-L106).

### Disciplina de 4 Estados de Interface no Side Panel
Para garantir previsibilidade operacional e proteção ao arquivo original do usuário, a bancada opera sob quatro estados visuais bem definidos:
- **Estado Vazio (*Empty State*):** Áreas de seleção e *Drag & Drop* compactas para entrada de arquivos locais.
- **Estado de Processamento (*Processing / Loading State*):** Barra de progresso com descrição da etapa atual, cessão de ciclos à thread principal (`yieldToEventLoop`) e botão de cancelamento imediato na Bancada de PDF (`AbortController`).
- **Estado de Erro e Recuperação (*Error State*):** Diagnóstico claro para arquivos corrompidos, formatos incompatíveis ou PDFs protegidos por senha/criptografia, garantindo que o arquivo original no computador permaneceu intacto.
- **Estado Ativo / Sucesso (*Ready / Success State*):** Bancada de manipulação ativa acompanhada de notificações *toast* e *banners* pós-exportação com comparativo objetivo de tamanho e páginas.

---

## 2. Os Quatro Módulos Atuais da Bancada

### 2.1. Editor de PDF / Bancada de PDF (Modo Padrão — `pdf`)
Controlado por [`PdfWorkbenchController`](src/sidepanel/modules/pdf-workbench/pdf-controller.js#L25-L944), [`PdfThumbnailScheduler`](src/sidepanel/modules/pdf-workbench/pdf-thumbnails.js#L15-L317) e [`PdfPagePlanState`](src/sidepanel/modules/pdf-workbench/pdf-actions.js#L11-L241), sobre os serviços [`pdf-engine.js`](src/services/pdf/pdf-engine.js) e [`pdf-compressor.js`](src/services/pdf/pdf-compressor.js):

- **Inspeção de Segurança e Fidelidade Documental ([`inspectPdfFidelity`](src/services/pdf/pdf-engine.js#L173-L450)):**
  - Bloqueio preventivo de PDFs protegidos por senha ou criptografia (`PasswordException` no `PDF.js` e `EncryptedPDFError` na `pdf-lib`, operando sem `ignoreEncryption` para evitar corrupção silenciosa).
  - Detecção de assinaturas digitais (`/Sig`, `SigFlags`, `ByteRange` + `Contents`), formulários interativos `AcroForm` (`Fields`), formulários dinâmicos `XFA`, scripts interativos embutidos (`/JavaScript`, `/JS`, `/AA`), fontes incorporadas (`/FontFile*`), dimensões/orientações mistas (`MediaBox` / `CropBox`) e anotações de página (`/Annots`, incluindo subtipos complexos como `/3D`, `/RichMedia`, `/Movie`, `/Sound`, `/Screen`, `/FileAttachment`, `/Watermark` e `/TrapNet`).
- **Grade Responsiva de Miniaturas Assíncronas ([`PdfThumbnailScheduler`](src/sidepanel/modules/pdf-workbench/pdf-thumbnails.js#L15-L241)):**
  - Renderização progressiva via `PDF.js v6.5.438` com priorização das páginas visíveis na viewport (`IntersectionObserver`) e limite estrito de concorrência (`MAX_CONCURRENT_RENDERS = 2`) para não bloquear a interface.
- **Manipulação de Páginas Individual e em Lote ([`PdfPagePlanState`](src/sidepanel/modules/pdf-workbench/pdf-actions.js#L11-L241)):**
  - Seleção individual, seleção de intervalo (`Shift + Clique`), selecionar todas, inverter seleção e limpar seleção.
  - Rotação em passos de 90° (`↺ -90°` e `↻ +90°`) por página ou em lote sobre as selecionadas.
  - Exclusão individual ou em lote (com trava que impede excluir 100% das páginas do documento).
  - Reordenação direta via *Drag & Drop* ou botões de movimentação passo a passo (`◀` / `▶`).
  - Botão **Restaurar** para reverter rotações, exclusões e reordenações sem precisar recarregar o arquivo do disco.
- **Gate Bloqueante de Fidelidade ([`evaluateExportFidelityGate`](src/services/pdf/pdf-engine.js#L459-L505)):**
  - Quando o documento possui limitações estruturais ou quando o modo de saída selecionado altera propriedades interativas/textuais, a interface exibe a lista exata de impactos e exige confirmação explícita do usuário antes de liberar a exportação.
- **Três Modos de Exportação e Compactação ([`processAndExportPdf`](src/services/pdf/pdf-compressor.js#L103-L348)):**
  1. **Padrão (`standard`):** Reconstrução e otimização estrutural via *Object Streams* (`useObjectStreams: true` na `pdf-lib`), preservando textos selecionáveis, vetores e proporções individuais de cada página (`_otimizado.pdf`).
  2. **Alta Compactação (`high`):** Reconstrução por rasterização controlada em HTML5 `<canvas>` (`144 DPI` padrão, teto de segurança de `2200 px` por dimensão máxima e codificação JPEG `q=0.72`). Exibe aviso explícito de que o texto deixará de ser selecionável/pesquisável e não promete percentual fixo de redução (`_compactado_alta.pdf`).
  3. **Apenas Reestruturar (`none`):** Aplica apenas o plano de páginas (giros, exclusões e nova ordem) sem compressão por *Object Streams* (`_modificado.pdf`).

### 2.2. Conversor de Arquivos (`converter`)
Controlado por [`ConverterController`](src/sidepanel/modules/converter/converter-controller.js#L19-L362):

- **Imagens para PDF Consolidado:** Converte uma ou múltiplas imagens (`PNG`, `JPG`/`JPEG`, `WebP`) em um único documento `PDF` local, ajustando cada página às dimensões da respectiva imagem via `pdf-lib`.
- **Conversão entre Formatos de Imagem:** Converte arquivos locais entre `PNG`, `JPG` (com preenchimento automático de fundo branco para transparências) e `WebP` utilizando HTML5 `<canvas>`.
- **Conversão Tabular Bidirecional (`CSV` ↔ `JSON`):**
  - `CSV → JSON`: Analisa arquivos CSV (com detecção de delimitador `;` ou `,` e tratamento de aspas escapadas em [`parseCSV`](src/utils/file-handlers.js#L291-L343)) e gera arquivo `.json` estruturado.
  - `JSON → CSV`: Converte arrays de objetos JSON em planilha `.csv` delimitada por `;` com escape seguro de quebras de linha e aspas.

### 2.3. Texto & LGPD (`text`)
Controlado por [`TextLgpdController`](src/sidepanel/modules/text-lgpd/text-controller.js#L21-L385) e pelo motor [`redactor.js`](src/utils/redactor.js):

- **Abertura e Edição Local:** Suporte a arquivos `.txt`, `.csv`, `.json`, `.md`, `.log` e `.xml`, com contagem em tempo real de tamanho em bytes, linhas e palavras ([`countTextStats`](src/utils/formatters.js#L43-L61)).
- **Anonimização Assistida LGPD ([`redactSensitiveData`](src/utils/redactor.js#L41-L70)):** Detecção e substituição seletiva por expressões regulares para cinco categorias de dados:
  - **CPF** → `[CPF_OMITIDO]`
  - **CNPJ** → `[CNPJ_OMITIDO]`
  - **E-mail** → `[EMAIL_OMITIDO]`
  - **Telefone** (fixo e celular com DDD) → `[TELEFONE_OMITIDO]`
  - **RG** → `[RG_OMITIDO]`
- **Padronização e Limpeza Textual:** Conversão rápida para `MAIÚSCULAS`, `minúsculas` e `Formato Título`, além de remoção de espaços/tabulações duplicadas e linhas em branco excedentes.
- **Localizar e Substituir ([`findAndReplace`](src/utils/redactor.js#L79-L103)):** Substituição global por termo literal ou Expressão Regular (`Regex`) com validação de sintaxe.
- **Ferramentas Contextuais para `CSV` e `JSON`:**
  - Alternância entre editor de texto puro e **Visualização em Tabela CSV** (construída de forma segura via `document.createElement` e `textContent`, sem uso de `innerHTML`).
  - Botões dedicados para **Formatar JSON** (indentação em 2 espaços) e **Minificar JSON** com validação imediata de erros de sintaxe.
- **Saída:** Cópia direta para a área de transferência ou download local com nome de arquivo editável.

### 2.4. Imagens (`images`)
Controlado por [`ImageToolsController`](src/sidepanel/modules/images/image-controller.js#L17-L216) e [`processImageCanvas`](src/utils/file-handlers.js#L350-L374):

- **Entrada Local:** Suporte a imagens `PNG`, `JPG`/`JPEG` e `WebP`.
- **Transformações em HTML5 `<canvas>`:**
  - Giro rápido de `90°` para a esquerda (`-90°`) ou para a direita (`+90°`) com recálculo automático de proporções.
  - Filtro **P&B (Scan)** (conversão em escala de cinza por luminância para documentos digitalizados).
  - Filtro **Inverter** (inversão de canais RGB).
  - Botão **Original** para descartar filtros/rotações e restaurar o estado inicial sem recarregar o arquivo.
- **Exportação:** Download local da imagem processada (`_editada.png`) mantendo o arquivo original intacto.

---

## 3. Processamento Local, Memória e Limites das Garantias de Privacidade

### 3.1. Isolamento de Rede e Segurança de Plataforma (Manifest V3)
- **Zero Tráfego Externo:** A extensão não realiza chamadas `fetch`, `XMLHttpRequest`, `WebSocket` ou `sendBeacon` para servidores externos.
- **Permissões Mínimas ([manifest.json](manifest.json#L11-L14)):** Declara exclusivamente `sidePanel` e `storage`, sem `host_permissions` ou acesso ao conteúdo das abas de navegação.
- **Content Security Policy Estrita ([manifest.json](manifest.json#L30-L32)):** Configurada com `script-src 'self'; object-src 'self'`, sem uso de `eval()`, `new Function()` ou scripts inline.
- **Hardening do Motor PDF.js ([`buildHardenedPdfJsParams`](src/services/pdf/pdf-engine.js#L79-L91)):** Toda leitura de PDF opera obrigatoriamente com `isEvalSupported: false`, `enableXfa: false`, `disableAutoFetch: true` e `disableStream: true`, utilizando o Web Worker local `src/vendor/pdfjs/pdf.worker.min.mjs`.

### 3.2. Ciclo de Vida em Memória Volátil e Uso de `chrome.storage.local`
- **Operação em Memória Volátil:** Documentos PDF, imagens e arquivos abertos na bancada são processados em memória RAM (`ArrayBuffer`, `Uint8Array`, `Blob` e `HTMLCanvasElement`) sobre cópias defensivas de bytes ([`cloneBytes`](src/utils/file-handlers.js#L48-L62)) e **nunca são persistidos** em `chrome.storage.local` ou `IndexedDB`.
- **Descarte Determinístico de Recursos ([`file-handlers.js`](src/utils/file-handlers.js#L64-L262)):**
  - Object URLs de visualização são revogadas imediatamente ao fechar ou substituir um documento ([`revokeDocumentViewUrls`](src/utils/file-handlers.js#L119-L150)) e no encerramento do painel (`pagehide`).
  - Object URLs de download possuem tempo de vida controlado (`DOWNLOAD_URL_TTL_MS = 60000` ms) com revogação automática após a conclusão do disparo.
  - Elementos `<canvas>` temporários de miniaturas, rasterização e conversão têm suas dimensões zeradas (`width = 0; height = 0`) por [`releaseCanvasMemory`](src/utils/file-handlers.js#L252-L262), e sessões do `PDF.js` executam `cleanup()` e `destroy()`.
- **Escopo Restrito de `chrome.storage.local`:** No fluxo ativo da extensão, o armazenamento local é utilizado exclusivamente para:
  1. `deskadmin_session`: registro de versão (`0.1.0`) e timestamp de instalação em [background.js](src/background/background.js#L17-L26).
  2. `sidepanel_pending_import`: chave transitória verificada e imediatamente removida via `storage.remove(['sidepanel_pending_import'])` em [`checkPendingImports`](src/sidepanel/modules/text-lgpd/text-controller.js#L141-L154).

### 3.3. Limites das Garantias de Privacidade (Responsabilidade Compartilhada LGPD/GDPR)
1. **Escopo da Garantia Técnica Local:** O Desk-Admin garante tecnicamente que nenhum byte dos arquivos abertos na extensão é transmitido para fora do navegador por ação do software.
2. **Natureza Assistida da Anonimização Textual:** A ferramenta **Anonimizar LGPD** do módulo *Texto & LGPD* opera por correspondência de padrões de expressões regulares (`CPF`, `CNPJ`, `E-mail`, `Telefone`, `RG`) em textos editáveis. Ela **não substitui a revisão humana final** do documento antes de seu compartilhamento externo: dados pessoais grafados fora dos padrões suportados, nomes próprios em texto livre ou informações contidas dentro de imagens/PDFs não submetidos a edição textual permanecem inalterados.
3. **Segurança do Ambiente do Usuário:** Como os arquivos originais e os arquivos exportados residem no sistema de arquivos local da máquina (pasta de Downloads) e textos copiados transitam pela área de transferência (*clipboard*) do sistema operacional, a proteção física e lógica da estação de trabalho e o cumprimento das políticas corporativas de proteção de dados permanecem sob responsabilidade do usuário e de sua organização.

---

## 4. Estrutura Real do Repositório

A árvore abaixo reflete o estado real do repositório, distinguindo os módulos ativos de runtime Manifest V3, a estrutura de governança multiagente em `.antigravity/`, o utilitário offline de geração de ícones (`DEV_OFFLINE_UTILITY`) e os arquivos legados da `PR01` reclassificados como `CONFIRMED_INACTIVE` após a auditoria empírica da `PR06` (conforme documentado em [orphan-candidates-registry.md](.antigravity/knowledge/orphan-candidates-registry.md)):

```text
extensao_Desk-Admin/
├── manifest.json                                  # Manifesto MV3 (sidePanel, storage, CSP estrita)
├── AGENTS.md                                      # Ponte constitucional e diretrizes globais de agentes
├── README.md                                      # Documentação operacional e arquitetural do projeto
├── .gitignore                                     # Regras de higiene de versionamento do repositório
├── .antigravity/                                  # Governança multiagente e base de conhecimento (10 domínios)
│   ├── core/                                      # Identidade do projeto e taxonomia epistêmica
│   ├── rules/                                     # Diretivas base (manifest.md), segurança/DLP e governança
│   ├── agents/                                    # Perfis constitucionais (OKAMI, VISIO, CODIUM, LEX, REX)
│   ├── orchestration/                             # Constituição, protocolo de 10 etapas e matriz de conflitos
│   ├── knowledge/                                 # Mapa arquitetural, catálogo de PRs, ADRs, licenças e órfãos
│   ├── memory/                                    # Contexto operacional ativo e registro de achados/drift
│   ├── rag/                                       # Especificação conceitual futura (HYPOTHESIS_OR_PROPOSAL)
│   ├── roadmap/                                   # Fases concluídas e propostas futuras do backlog
│   ├── evaluations/                               # Rubrica objetiva de 7 indicadores e auditorias de PRs
│   └── templates/                                 # Modelos padronizados de especificação, handoff e ADR
└── src/
    ├── assets/
    │   └── icons/
    │       ├── icon16.png                         # Ícone oficial 16x16 (ATIVO no manifest.json)
    │       ├── icon48.png                         # Ícone oficial 48x48 (ATIVO no manifest.json)
    │       ├── icon128.png                        # Ícone oficial 128x128 (ATIVO no manifest.json)
    │       └── generate-icons.js                  # [DEV_OFFLINE_UTILITY] Gerador offline Node.js dos ícones PNG
    ├── background/
    │   └── background.js                          # Service Worker MV3 (openPanelOnActionClick + sessão local)
    ├── sidepanel/
    │   ├── sidepanel.html                         # Estrutura DOM dos 4 modos operacionais do Side Panel
    │   ├── sidepanel.css                          # Folha de estilos utilitária e responsiva do Side Panel
    │   ├── main.js                                # Orquestrador central ES Module (DeskAdminOrchestrator)
    │   ├── modules/
    │   │   ├── pdf-workbench/
    │   │   │   ├── pdf-controller.js              # Modo 1: Controlador da Bancada de PDF
    │   │   │   ├── pdf-thumbnails.js              # Agendador assíncrono de miniaturas (pool = 2)
    │   │   │   └── pdf-actions.js                 # Estado e ações do plano de páginas (seleção, giro, D&D)
    │   │   ├── converter/
    │   │   │   └── converter-controller.js        # Modo 2: Conversor local (Imagens -> PDF, Imagens, CSV <-> JSON)
    │   │   ├── text-lgpd/
    │   │   │   └── text-controller.js             # Modo 3: Texto, CSV tabular, JSON e anonimização LGPD
    │   │   └── images/
    │   │       └── image-controller.js            # Modo 4: Giro 90°, filtro P&B (Scan) e inversão em Canvas
    │   └── sidepanel.js                           # [CONFIRMED_INACTIVE] Controlador monolítico legado da PR01
    ├── services/
    │   └── pdf/
    │       ├── pdf-engine.js                      # Motor PDF local (PDF.js hardened + pdf-lib + gate de fidelidade)
    │       └── pdf-compressor.js                  # Pipeline de exportação/compactação (standard, high, none)
    ├── utils/
    │   ├── file-handlers.js                       # I/O local, cloneBytes, ciclo de Blob URLs e limpeza de Canvas
    │   ├── redactor.js                            # Motor Regex de anonimização LGPD e localizar/substituir
    │   ├── formatters.js                          # Formatação de bytes, datas pt-BR, estatísticas e categorias
    │   └── storage.js                             # Abstração para chrome.storage.local (fallback localStorage)
    ├── vendor/
    │   ├── pdfjs/
    │   │   ├── pdf.min.mjs                        # Mozilla PDF.js v6.5.438 (ES Module principal)
    │   │   ├── pdf.worker.min.mjs                 # Mozilla PDF.js v6.5.438 (Web Worker local)
    │   │   └── LICENSE                            # Licença Apache-2.0
    │   └── pdflib/
    │       ├── pdf-lib.min.js                     # pdf-lib v1.17.1 (Bundle UMD carregado em sidepanel.html)
    │       ├── pdf-lib.esm.min.js                 # pdf-lib v1.17.1 (Módulo ES local)
    │       └── LICENSE.md                         # Licença MIT
    └── popup/                                     # [CONFIRMED_INACTIVE] Interface de popup legado da PR01
        ├── popup.html
        ├── popup.css
        └── popup.js
```

---

## 5. Instalação, Execução e Desenvolvimento

### 5.1. Pré-requisitos
- Navegador **Google Chrome** (versão 114 ou superior, com suporte nativo à API `chrome.sidePanel` do Manifest V3) ou navegador baseado em Chromium compatível.
- **Zero Build Step:** O projeto utiliza JavaScript ES Modules nativos e bibliotecas já vendorizadas localmente em `src/vendor/`. Não é necessário executar `npm install` ou bundlers para instalar ou rodar a extensão.

### 5.2. Como Instalar no Google Chrome (`Load unpacked`)
1. Clone ou baixe este repositório em sua máquina local.
2. Abra o Google Chrome e acesse `chrome://extensions/` na barra de endereços.
3. No canto superior direito, ative a chave **Modo do desenvolvedor** (*Developer mode*).
4. No canto superior esquerdo, clique em **Carregar sem compactação** (*Load unpacked*).
5. Selecione a pasta raiz deste repositório (`extensao_Desk-Admin`, onde está localizado o arquivo [manifest.json](manifest.json)).

### 5.3. Como Executar
1. Fixe o ícone do **Desk-Admin** na barra de ferramentas do Chrome (ícone de quebra-cabeça de extensões).
2. **Clique diretamente no ícone do Desk-Admin:** o Service Worker ([src/background/background.js](src/background/background.js#L9-L13)) configura `openPanelOnActionClick: true`, abrindo imediatamente a bancada no **Painel Lateral (Side Panel)** na aba **PDF**.
3. Utilize a barra de navegação superior do painel para alternar entre **PDF**, **Conversor**, **Texto & LGPD** e **Imagens**.

### 5.4. Fluxo de Desenvolvimento e Depuração Local
- **Alterações em `src/sidepanel/**`, `src/services/**` ou `src/utils/**`:** Salve o arquivo modificado e recarregue o Painel Lateral (ou clique no botão **Atualizar** `↻` do card da extensão em `chrome://extensions/`).
- **Alterações em `manifest.json` ou `src/background/background.js`:** Acesse `chrome://extensions/` e clique no botão **Atualizar** (`↻`) da extensão **Desk-Admin**.
- **Inspeção de DevTools:** Para inspecionar o DOM ou o console do painel lateral sem expor dados sensíveis, clique com o botão direito dentro do Side Panel aberto e selecione **Inspecionar**.
- **Governança do Repositório:** Qualquer evolução de código ou documentação segue as regras constitucionais descritas em [AGENTS.md](AGENTS.md) e no protocolo de 10 etapas ([.antigravity/orchestration/workflow-protocol.md](.antigravity/orchestration/workflow-protocol.md)).

---

## 6. Dependências Locais e Licenças de Terceiros

Todas as bibliotecas de terceiros utilizadas em runtime estão vendorizadas em `src/vendor/` e auditadas em [third-party-licenses.md](.antigravity/knowledge/third-party-licenses.md):

| Biblioteca | Versão | Licença | Localização no Repositório | Papel Técnico |
| :--- | :---: | :---: | :--- | :--- |
| **Mozilla PDF.js** | `6.5.438` | Apache-2.0 ([LICENSE](src/vendor/pdfjs/LICENSE)) | `src/vendor/pdfjs/` | Leitura isolada de PDFs, renderização progressiva de miniaturas e rasterização controlada em Canvas com hardening ativo. |
| **pdf-lib** | `1.17.1` | MIT ([LICENSE.md](src/vendor/pdflib/LICENSE.md)) | `src/vendor/pdflib/` | Inspeção estrutural de objetos PDF, rotação/exclusão/reordenação de páginas, otimização via *Object Streams* e criação de PDFs a partir de imagens. |
