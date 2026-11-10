# Inventário de Licenças de Terceiros e Dependências Vendorizadas

- **Classe Epistêmica:** `DERIVED_DOC` (auditado sobre `src/vendor/**`)
- **Domínio:** `.antigravity/knowledge/`
- **Fontes Primárias Vinculadas:** [04-lex-compliance.md](../agents/04-lex-compliance.md#L5-L8), [src/vendor/pdfjs/LICENSE](../../src/vendor/pdfjs/LICENSE), [src/vendor/pdflib/LICENSE.md](../../src/vendor/pdflib/LICENSE.md)

---

## 1. Resumo das Bibliotecas Vendorizadas no Repositório

O Desk-Admin não utiliza pacotes remotos em runtime nem possui `package.json` na raiz. Todas as bibliotecas de terceiros estão vendorizadas localmente dentro de `src/vendor/`:

| Biblioteca | Versão Verificada | Licença | Arquivos no Repositório | Arquivo de Licença Local | Status de Compliance (`LEX`) |
| :--- | :---: | :---: | :--- | :--- | :---: |
| **Mozilla PDF.js** (`pdfjs-dist`) | `6.5.438` | **Apache License 2.0** (Permissiva) | [src/vendor/pdfjs/pdf.min.mjs](../../src/vendor/pdfjs/pdf.min.mjs)<br>[src/vendor/pdfjs/pdf.worker.min.mjs](../../src/vendor/pdfjs/pdf.worker.min.mjs) | [src/vendor/pdfjs/LICENSE](../../src/vendor/pdfjs/LICENSE#L1-L177) | **APROVADA** (Sem copyleft GPL/AGPL; licença original presente em `src/vendor/pdfjs/LICENSE`) |
| **pdf-lib** (Andrew Dillon) | `1.17.1` | **MIT License** (Permissiva) | [src/vendor/pdflib/pdf-lib.min.js](../../src/vendor/pdflib/pdf-lib.min.js)<br>[src/vendor/pdflib/pdf-lib.esm.min.js](../../src/vendor/pdflib/pdf-lib.esm.min.js) | [src/vendor/pdflib/LICENSE.md](../../src/vendor/pdflib/LICENSE.md#L1-L21) | **APROVADA** (Permissiva; aviso de copyright e licença MIT preservados em `src/vendor/pdflib/LICENSE.md`) |

---

## 2. Como Cada Dependência é Carregada e Isolada

1. **PDF.js (`v6.5.438`):**
   - Importado via ES Module estático em [src/services/pdf/pdf-engine.js](../../src/services/pdf/pdf-engine.js#L12).
   - O Web Worker é resolvido localmente via `chrome.runtime.getURL('src/vendor/pdfjs/pdf.worker.min.mjs')` ([src/services/pdf/pdf-engine.js](../../src/services/pdf/pdf-engine.js#L20-L24)), sem qualquer fallback para CDN externo.
2. **pdf-lib (`v1.17.1`):**
   - Carregado localmente via tag `<script src="../vendor/pdflib/pdf-lib.min.js"></script>` em [src/sidepanel/sidepanel.html](../../src/sidepanel/sidepanel.html#L342) (`globalThis.PDFLib`), com fallback para importação local de `src/vendor/pdflib/pdf-lib.esm.min.js` em `getPdfLib()` ([src/services/pdf/pdf-engine.js](../../src/services/pdf/pdf-engine.js#L33-L42)).

