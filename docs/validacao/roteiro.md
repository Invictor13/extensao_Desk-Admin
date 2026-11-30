# Roteiro de Validação Manual e Release — Desk-Admin v1.0.0

## Objetivo
Validar o pacote final `Desk-Admin-1.0.0.zip` gerado por `scripts/build-release.ps1` antes da publicação na Chrome Web Store.

## 1. Preparação do Pacote
1. Executar `.\scripts\build-release.ps1`.
2. Extrair `Desk-Admin-1.0.0.zip` para uma pasta temporária.
3. Em `chrome://extensions/`, ativar **Modo do desenvolvedor** e carregar a pasta extraída via **Carregar sem compactação**.
4. Verificar que o ícone do **Desk-Admin** abre diretamente em tela cheia (`src/sidepanel/sidepanel.html?mode=tab`).

## 2. Checklist Funcional (v1.0.0)
- **Bancada de PDF (`pdf`)**:
  - Abrir PDFs multi-página (grade 3×2 com rolagem fluida).
  - Reordenar, girar, excluir e restaurar páginas.
  - Exportar nos modos **Sem perda**, **Fotos equilibradas** e **Fotos menores** confirmando redução de tamanho e **preservação de 100% do texto pesquisável**.
  - Confirmar bloqueio seguro para PDF protegido por senha/criptografia sem perda do original.
- **Compactar Mídia (`compressor`)**:
  - **Imagens (`.jpg`, `.png`, `.webp`)**: redução em todos os 4 níveis preservando `.jpg`.
  - **Áudios (`.mp3`)**: redução em todos os 4 níveis preservando `.mp3` via `lamejs` local (e trava *No-Bloat*).
  - **Vídeos (`.mp4`)**: redução preservando `.mp4`, além de *Snapshot HD* e *Extrair Áudio*.
- **Converter Arquivos (`converter`)**:
  - **Áudio**: conversão rápida para `WAV`, `MP3 (192 kbps)`, `WebM · Opus` e `OGG · Opus` (+ `M4A · AAC`).
  - **Vídeo**: extração de áudio (`WAV` / `MP3`), captura de quadro (`PNG` / `JPG`) e transcodificação (`WebM` / `MP4`).
  - **Imagens**: consolidação em `PDF` e conversão entre `PNG`, `JPG`, `WebP`, `BMP` e `AVIF`.
  - **Planilhas**: prévia tabular e conversão de `ODS`, `ODT`, `XLSX`, `CSV`, `TSV` e `JSON`.

## 3. Segurança e Privacidade
- Confirmar ausência de requisições externas no DevTools (`Network`) durante todo o uso.
- Confirmar que apenas `storage` é solicitado no `manifest.json`.
