# Política de Segurança, Privacidade Local e Prevenção de Vazamentos (DLP/LGPD)

- **Classe Epistêmica:** `SOURCE_OF_TRUTH`
- **Domínio:** `.antigravity/rules/`
- **Fontes Primárias Vinculadas:** [manifest.md](manifest.md), [04-lex-compliance.md](../agents/04-lex-compliance.md), [constitution.md](../orchestration/constitution.md#L37-L39)

---

## 1. Isolamento Client-Side e Restrições de Plataforma

Em conformidade com as diretivas fundadoras de [manifest.md](manifest.md#L3-L11) e o poder de veto inegociável do agente **LEX** ([04-lex-compliance.md](../agents/04-lex-compliance.md#L27-L29)):

1. **Zero Tráfego Externo:** Nenhum byte de documento aberto pelo usuário (PDF, TXT, CSV, JSON, Markdown ou Imagem) pode ser transmitido por `fetch`, `XMLHttpRequest`, `WebSocket`, `navigator.sendBeacon` ou elementos de mídia remotos.
2. **Hardening do Motor PDF.js:** Conforme implementado em [src/services/pdf/pdf-engine.js](../../src/services/pdf/pdf-engine.js#L75-L105), toda instância de `getDocument()` opera obrigatoriamente com `isEvalSupported: false`, `enableXfa: false`, `disableAutoFetch: true` e `disableStream: true`.
3. **Permissões Mínimas no Manifest V3:** O arquivo [manifest.json](../../manifest.json#L11-L14) declara exclusivamente `sidePanel` e `storage`. Qualquer adição de permissão exige auditoria prévia do **LEX** e autorização expressa de **Victor**.

---

## 2. Segurança de Armazenamento Local e Ciclo de Vida de Memória

Processamento local não equivale automaticamente a armazenamento seguro ([04-lex-compliance.md](../agents/04-lex-compliance.md#L11-L12)):

1. **Chaves Utilizadas em `chrome.storage.local`:**
   - `deskadmin_session`: metadados básicos de inicialização (`initializedAt`, `version`) gravados em [src/background/background.js](../../src/background/background.js#L17-L26).
   - `sidepanel_pending_import`: transferência transitória de rascunho de texto, consumida e imediatamente removida via `storage.remove(['sidepanel_pending_import'])` em [src/sidepanel/modules/text-lgpd/text-controller.js](../../src/sidepanel/modules/text-lgpd/text-controller.js#L112-L126).
2. **Proibição de Retenção Indevida:** Documentos PDF, imagens e arquivos carregados pelo usuário na bancada operam exclusivamente em memória volátil (`ArrayBuffer`, `Uint8Array`, `Blob`) e nunca são persistidos em `chrome.storage.local` ou `IndexedDB`.
3. **Descarte Determinístico de Recursos Gráficos e Blobs:**
   - URLs de visualização (`createViewObjectUrl`) são revogadas ao fechar ou trocar o documento ([src/utils/file-handlers.js](../../src/utils/file-handlers.js#L70-L135)).
   - URLs de download (`triggerFileDownload`) possuem revogação controlada pós-TTL (`DOWNLOAD_URL_TTL_MS = 60000` em [src/utils/file-handlers.js](../../src/utils/file-handlers.js#L68)).
   - Elementos `<canvas>` temporários de miniaturas, conversão ou compressão sofrem limpeza explícita (`width = 0; height = 0`) via `releaseCanvasMemory()` ([src/utils/file-handlers.js](../../src/utils/file-handlers.js#L252-L260)).

---

## 3. Prevenção de Vazamento de Dados (DLP) na Governança e Logs

1. **Exclusão de Transcripts Brutos por Padrão:** Arquivos `transcript.jsonl` e `transcript_full.jsonl` possuem política `exclude_by_default: true` ([constitution.md](../orchestration/constitution.md#L38)) e jamais podem ser copiados para `.antigravity/` ou indexados.
2. **Proibição de Dados Sensíveis em Documentação e Console:** É proibido registrar CPF, CNPJ, RG, e-mail, telefone, textos de documentos reais de usuários, tokens, credenciais ou variáveis de ambiente em `console.log`/`console.error` ou nos catálogos de `.antigravity/`.
3. **Governança de Licenças de Terceiros:** Pacotes em `src/vendor/` devem manter seus arquivos `LICENSE` originais preservados e auditados pelo **LEX**; dependências copyleft (`GPL`, `AGPL`) sofrem bloqueio preventivo ([04-lex-compliance.md](../agents/04-lex-compliance.md#L7)).

