<p align="center">
  <img src="docs/media/banner.jpg" alt="Desk-Admin — Documentos, mídia e produtividade em um só lugar" width="680">
</p>

# Desk-Admin — Bancada Local de Documentos e Mídia

O **Desk-Admin** (`v1.0.0`) é uma extensão para **Google Chrome (Manifest V3)** projetada como uma bancada de produtividade **100% Client-Side**, abrindo em tela cheia para manipular PDFs, compactar mídia e converter arquivos localmente no navegador.

Todo o processamento ocorre exclusivamente na memória local do dispositivo, sem envio de arquivos, textos ou telemetria para servidores externos.

---

## Sumário

1. [Galeria e Vídeo Promocional](#1-galeria-e-vídeo-promocional)
2. [Os Três Módulos da Bancada](#2-os-três-módulos-da-bancada)
3. [Privacidade e Segurança](#3-privacidade-e-segurança)
4. [Instalação e Execução](#4-instalação-e-execução)
5. [Dependências Locais e Licenças de Terceiros](#5-dependências-locais-e-licenças-de-terceiros)
6. [Licença](#6-licença)

---

## 1. Galeria e Vídeo Promocional

- 🎬 **[Assistir ao Vídeo Promocional (MP4)](docs/media/demo.mp4)**

| Tela Inicial (Tema Claro) | Tela Inicial (Tema Escuro) |
| :---: | :---: |
| ![Tela Inicial Claro](docs/media/home-light.jpg) | ![Tela Inicial Escuro](docs/media/home-dark.jpg) |

| Bancada de PDF | Prévia de Planilha (ODS / XLSX / CSV) |
| :---: | :---: |
| ![Bancada de PDF](docs/media/pdf-workbench.jpg) | ![Prévia de Planilha ODS](docs/media/converter-ods.jpg) |

| Conversor de Mídia (Tema Claro) | Conversor de Mídia (Tema Escuro) |
| :---: | :---: |
| ![Conversor Claro](docs/media/converter-image-light.jpg) | ![Conversor Escuro](docs/media/converter-image-dark.jpg) |

---

## 2. Os Três Módulos da Bancada

### 1.1. Editor e Compactador de PDF (`pdf`)
- Visualização em grade 3×2 com rolagem fluida e zoom por página.
- Reorganização, rotação, exclusão, extração de páginas, anexação de PDFs/imagens e carimbo/numeração.
- Compactação local avançada em 3 níveis (**Sem perda**, **Fotos equilibradas** e **Fotos menores**), preservando texto pesquisável e mantendo arquivos assinados protegidos.

### 1.2. Compactar Mídia (`compressor`)
- **Imagens** (`.jpg`, `.png`, `.webp`, `.avif`): redução de peso mantendo o formato e qualidade visual.
- **Áudios** (`.mp3`, `.wav`, `.ogg`, `.m4a`): compactação local para **`.mp3`** (via `lamejs`) ou **Opus (`.ogg`)** em 4 níveis, com trava *No-Bloat*.
- **Vídeos** (`.mp4`, `.webm`, `.mov`): redução de resolução e bitrate preservando **`.mp4`** nativo quando suportado, além de *Snapshot HD* e extração de áudio.

### 1.3. Converter Arquivos (`converter`)
- **Áudio:** conversão rápida local para **WAV**, **MP3 (192 kbps)**, **WebM · Opus**, **OGG · Opus** e **M4A · AAC**.
- **Vídeo:** extração de áudio (**WAV** / **MP3**), captura de quadro (**PNG** / **JPG**) e transcodificação (**WebM** / **MP4**).
- **Imagens:** consolidação em **PDF**, ou conversão entre **PNG**, **JPG**, **WebP**, **AVIF** e **BMP**.
- **Planilhas:** leitura e prévia tabular de **ODS**, **ODT**, **XLSX**, **CSV**, **TSV** e **JSON**, com exportação para **CSV Brasil (`;`)**, **CSV Internacional (`,`)**, **JSON** e **ODS**.

---

## 3. Privacidade e Segurança

- **100% Local:** zero requisições de rede externas e zero telemetria.
- **Manifest V3:** CSP estrita (`script-src 'self' 'wasm-unsafe-eval'; object-src 'self'`).
- Consulte a [Política de Privacidade](PRIVACY.md) para detalhes completos.

---

## 4. Instalação e Execução

### 3.1. Instalar manualmente (`Load unpacked`)
1. Baixe ou clone este repositório.
2. Abra `chrome://extensions/` no Google Chrome e ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e selecione a pasta raiz onde está o arquivo [manifest.json](manifest.json).
4. Clique no ícone do **Desk-Admin** na barra do navegador para abrir a bancada em tela cheia.

### 3.2. Gerar pacote de release
```powershell
.\scripts\build-release.ps1
```
O script executa os testes em `tests/pdf-stress.mjs`, valida os recursos obrigatórios e gera o arquivo `Desk-Admin-1.0.0.zip` com seu respectivo manifesto SHA-256.

---

## 5. Dependências Locais e Licenças de Terceiros

Todas as bibliotecas de terceiros utilizadas em runtime estão vendorizadas em `src/vendor/` e documentadas em [VENDOR_MANIFEST.md](src/vendor/VENDOR_MANIFEST.md):

| Biblioteca | Versão | Licença | Localização | Papel Técnico |
| :--- | :---: | :---: | :--- | :--- |
| **Mozilla PDF.js** | `6.5.438` | Apache-2.0 ([LICENSE](src/vendor/pdfjs/LICENSE)) | `src/vendor/pdfjs/` | Leitura isolada de PDFs, renderização de miniaturas e decodificação WASM (OpenJPEG/JBIG2/QCMS). |
| **pdf-lib** | `1.17.1` | MIT ([LICENSE.md](src/vendor/pdflib/LICENSE.md)) | `src/vendor/pdflib/` | Manipulação estrutural de PDFs, otimização de objetos e geração de PDF a partir de imagens. |
| **lamejs (LAME)** | `1.2.1` | LGPL ([LICENSE](src/vendor/lamejs/LICENSE)) | `src/vendor/lamejs/` | Codificação local de áudio MP3 ([lame.sourceforge.net](https://lame.sourceforge.net)). |

---

## 6. Licença

Distribuído sob a **Licença MIT** — veja o arquivo [LICENSE](LICENSE).
