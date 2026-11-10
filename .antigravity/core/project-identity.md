# Identidade Pétrea do Projeto — Desk-Admin

- **Classe Epistêmica:** `SOURCE_OF_TRUTH`
- **Domínio:** `.antigravity/core/`
- **Fontes Primárias Vinculadas:** [manifest.json](../../manifest.json), [manifest.md](../rules/manifest.md), [constitution.md](../orchestration/constitution.md)

---

## 1. Missão e Propósito Operacional

O **Desk-Admin** é uma extensão para Google Chrome baseada em **Manifest V3** (`manifest_version: 3`, versão atual `0.1.0`), projetada como uma bancada de produtividade administrativa e manipulação documental **100% Client-Side**.

O produto elimina fricções diárias de rotinas de escritório (manipulação estrutural e compressão controlada de PDFs, conversão local de arquivos, higienização/anonimização de textos sob a ótica da LGPD e ajustes rápidos de imagens digitalizadas) operando diretamente no **Chrome Side Panel** (`src/sidepanel/sidepanel.html`).

---

## 2. Princípios Inegociáveis do Produto

1. **Processamento 100% Local e Isolamento Absoluto (LGPD/GDPR):**
   - Nenhum arquivo, documento, imagem, texto ou metadado do usuário trafega para servidores externos.
   - Zero telemetria externa, zero chamadas de rede para processamento documental e zero dependência de serviços pagos ou APIs remotas.
2. **Conformidade Estrita com Chrome Manifest V3:**
   - Content Security Policy restrita (`script-src 'self'; object-src 'self'` em [manifest.json](../../manifest.json#L30-L32)).
   - Proibição absoluta de `eval()`, `new Function()`, scripts inline ou `innerHTML` não sanitizado.
   - Princípio do menor privilégio em permissões declaradas: apenas `sidePanel` e `storage` ([manifest.json](../../manifest.json#L11-L14)).
3. **Fidelidade Documental e Preservação do Original:**
   - Os arquivos de entrada do usuário nunca são sobrescritos; toda operação atua sobre cópias em memória (`Uint8Array` / `Blob` / `Canvas`) e bloqueia degradações silenciosas de formulários, assinaturas digitais ou criptografia ([src/services/pdf/pdf-engine.js](../../src/services/pdf/pdf-engine.js#L1-L10)).
4. **Soberania Humana (Victor — Nível 0):**
   - Toda definição de escopo macro, aprovação de PR, alteração de permissões, exclusão de arquivos ou comando Git depende de autorização expressa de **Victor** ([constitution.md](../orchestration/constitution.md#L12-L14)).
5. **Preservação do Patrimônio Constitucional:**
   - Os cinco arquivos fundadores ([.antigravity/rules/manifest.md](../rules/manifest.md), [01-okami-product.md](../agents/01-okami-product.md), [02-visio-frontend.md](../agents/02-visio-frontend.md), [03-codium-architect.md](../agents/03-codium-architect.md) e [04-lex-compliance.md](../agents/04-lex-compliance.md)) são imutáveis ([constitution.md](../orchestration/constitution.md#L29)).

