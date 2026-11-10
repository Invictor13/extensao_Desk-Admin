# Diretivas do Projeto: Desk-Admin (Extensão de Navegador)

## 1. Arquitetura Base
- Plataforma: Google Chrome Manifest V3.
- Processamento: 100% Client-Side (privacidade de dados de escritório, conformidade estrita com LGPD/GDPR). Nenhuns ficheiros ou documentos devem ser enviados para servidores externos.
- UI: Painel lateral (Side Panel API) ou Popup limpo, sem dependências desnecessárias.

## 2. Restrições Técnicas
- Não utilizar bibliotecas pesadas de Node que dependam de `fs` nativo sem compatibilidade com browser.
- Todo o manuseamento de ficheiros (PDF, imagens) deve recorrer a APIs de Web Streams, Blobs e WebAssembly (Wasm).
- Nunca gerar código que utilize `eval()` ou scripts inline no HTML (bloqueado pela Content Security Policy do Manifest V3).