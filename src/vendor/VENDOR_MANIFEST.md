# MANIFESTO DE DEPENDÊNCIAS VENDORIZADAS — DESK-ADMIN (PR02)

**Responsáveis:** CODIUM (Arquitetura) & LEX (Segurança, Privacidade & Compliance)  
**Política de Execução:** 100% Local (Zero CDN / Zero Requisições de Rede)  
**CSP Ativa (`manifest.json`):** `"script-src 'self' 'wasm-unsafe-eval'; object-src 'self'"`

---

## 1. Mozilla PDF.js (`pdfjs-dist`)

- **Pacote Oficial:** `pdfjs-dist`
- **Versão Fixada:** `6.5.438` (Paridade estrita entre biblioteca principal e Web Worker)
- **Licença:** Apache License 2.0 (Arquivo integral em `src/vendor/pdfjs/LICENSE`)
- **Origem Oficial:** `https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-6.5.438.tgz`
- **Mitigação de Vulnerabilidades:** Substitui versões `3.x` vulneráveis à CVE-2024-4367. Operado sob hardening estrito em `src/services/pdf/pdf-engine.js`:
  - `isEvalSupported: false`
  - `enableXfa: false`
  - `disableAutoFetch: true`
  - `disableStream: true`

| Arquivo Local | Tamanho (Bytes) | Hash SHA-256 |
| :--- | :---: | :--- |
| `src/vendor/pdfjs/pdf.min.mjs` | `474.284` | `3A88402882CFA3E7E72C2C9B5149F52F0F88BAF1C5B62AA11A41ABDBC2072440` |
| `src/vendor/pdfjs/pdf.worker.min.mjs` | `1.271.915` | `1E64C8240E54735EC5913B37ACD5134747799CB8C6BB3777C70ADBC01232D2AA` |

---

## 2. pdf-lib (`pdf-lib`)

- **Pacote Oficial:** `pdf-lib`
- **Versão Fixada:** `1.17.1`
- **Licença:** MIT License (Arquivo integral em `src/vendor/pdflib/LICENSE.md`)
- **Origem Oficial:** `https://registry.npmjs.org/pdf-lib/-/pdf-lib-1.17.1.tgz`
- **Diretriz de Segurança:** Carregado sem `ignoreEncryption` para garantir captura determinística de `EncryptedPDFError` em arquivos protegidos por senha/criptografia.

| Arquivo Local | Tamanho (Bytes) | Hash SHA-256 |
| :--- | :---: | :--- |
| `src/vendor/pdflib/pdf-lib.min.js` | `525.099` | `0F9A5CAD07941F0826586C94E089D89B918C46E5C17CF2D5A3C6F666E3BC694F` |
| `src/vendor/pdflib/pdf-lib.esm.min.js` | `523.417` | `72C052D97B4D5D9FA6CDBDCB7AD709F03D4DDB1122390CB3AFEBA4D88651D969` |


---

## 3. lamejs (`lamejs`)

- **Pacote Oficial:** `lamejs` (porta JS do projeto LAME — https://lame.sourceforge.net)
- **Versão Fixada:** `1.2.1`
- **Licença:** LGPL (Arquivo integral em `src/vendor/lamejs/LICENSE`)
- **Origem Oficial:** `https://registry.npmjs.org/lamejs/-/lamejs-1.2.1.tgz`
- **Conformidade LGPL:** Carregado como arquivo separado (`<script src="../vendor/lamejs/lame.min.js">`) sem modificações no código da biblioteca.

| Arquivo Local | Tamanho (Bytes) | Hash SHA-256 |
| :--- | :---: | :--- |
| `src/vendor/lamejs/lame.min.js` | `156.043` | `15D285E2587B3BDBFD18A68DE6CE07CC074F7480A82C3815DA2DC1C348EC6DF4` |
