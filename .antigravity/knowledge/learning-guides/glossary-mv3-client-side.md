# Glossário Técnico Vivo — Manifest V3 e Engenharia Client-Side (REX)

- **Classe Epistêmica:** `DERIVED_DOC` (material didático ancorado no código real do Desk-Admin)
- **Domínio:** `.antigravity/knowledge/learning-guides/`
- **Responsável:** Agente **REX** (Responsabilidade 1 — Professor do Projeto em [05-rex-knowledge.md](../../agents/05-rex-knowledge.md#L24-L28))

---

## Conceitos Fundamentais Aplicados no Desk-Admin

### 1. Manifest V3 (MV3) e Service Worker
- **O que é:** Arquitetura de extensões do Google Chrome que substitui páginas de fundo persistentes por um **Service Worker** orientado a eventos e impõe restrições rígidas de segurança (proibição de código hospedado remotamente).
- **Onde está no Desk-Admin:** Declarado em [manifest.json](../../../manifest.json#L2-L32) e implementado em [src/background/background.js](../../../src/background/background.js#L1-L28), onde o evento `chrome.runtime.onInstalled` configura a abertura automática do Side Panel.

### 2. Content Security Policy (`CSP`)
- **O que é:** Política de segurança do navegador que bloqueia execução de strings como código (`eval()`, `new Function()`) e scripts inline no HTML para mitigar ataques de injeção (XSS).
- **Onde está no Desk-Admin:** Definida em [manifest.json](../../../manifest.json#L30-L32) como `"script-src 'self'; object-src 'self'"` e reforçada no motor de PDF com `isEvalSupported: false` ([src/services/pdf/pdf-engine.js](../../../src/services/pdf/pdf-engine.js#L93)).

### 3. `ArrayBuffer`, `Uint8Array` e *Detached Buffers* (`cloneBytes`)
- **O que é:** `ArrayBuffer` representa um bloco fixo de bytes brutos na memória RAM, manipulado por meio de *views* tipadas como `Uint8Array`. Quando o `PDF.js` envia um `ArrayBuffer` para seu Web Worker (`pdf.worker.min.mjs`), o navegador **transfere a posse** da memória (*zero-copy transfer*), tornando o buffer original "desanexado" (*detached*, `byteLength === 0`) na thread principal.
- **Onde está no Desk-Admin:** Para impedir que o buffer original do documento PDF seja inutilizado após a primeira leitura do PDF.js, a função `cloneBytes()` em [src/utils/file-handlers.js](../../../src/utils/file-handlers.js#L48-L62) cria uma cópia isolada (`new Uint8Array(bufferOrBytes.slice(0))`) antes de cada operação.

### 4. `Blob` e Ciclo de Vida de `Object URL` (`URL.createObjectURL` / `URL.revokeObjectURL`)
- **O que é:** Um `Blob` encapsula dados binários ou textuais em memória. `URL.createObjectURL(blob)` gera um endereço local temporário (`blob:chrome-extension://...`) que aponta para esse bloco na RAM. Se nunca for revogado com `URL.revokeObjectURL()`, a memória permanece retida (*memory leak*); se for revogado cedo demais, um download ou imagem em exibição falha.
- **Onde está no Desk-Admin:** Gerenciado em [src/utils/file-handlers.js](../../../src/utils/file-handlers.js#L64-L165), separando URLs de visualização (revogadas imediatamente ao fechar o arquivo via `revokeDocumentViewUrls`) de URLs de download (revogadas após `DOWNLOAD_URL_TTL_MS = 60000` ms).

### 5. Otimização Estrutural (`Object Streams`) vs. Rasterização em `<canvas>`
- **O que é:**
  - **Otimização Estrutural (`standard`):** Reescreve a tabela de objetos internos do PDF usando fluxos comprimidos (`useObjectStreams: true` no `pdf-lib`), preservando 100% do texto selecionável e gráficos vetoriais.
  - **Rasterização (`high`):** Desenha cada página do PDF como uma imagem matricial em um `<canvas>` (144–150 DPI), comprime em JPEG (`q = 0.72`) e monta um novo PDF com essas imagens. Reduz arquivos pesados de escaneamento, mas converte texto selecionável em imagem achatada.
- **Onde está no Desk-Admin:** Implementado em [src/services/pdf/pdf-compressor.js](../../../src/services/pdf/pdf-compressor.js#L1-L349), com aviso explícito na interface quando o modo `high` ou o portão de fidelidade (`evaluateExportFidelityGate`) detecta camadas sensíveis.

