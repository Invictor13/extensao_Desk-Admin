# Desk-Admin (Extensão de Navegador)

Extensão para Google Chrome (Manifest V3) focada em produtividade administrativa e manipulação segura de documentos 100% **Client-Side** (em total conformidade com a LGPD e GDPR).

---

## 🔒 Diretrizes de Privacidade e Segurança
- **100% Client-Side:** Nenhum documento, texto ou arquivo processado trafega ou é enviado para servidores externos.
- **Zero Scripts Inline / Zero `eval()`:** Totalmente alinhado à Content Security Policy estrita do Manifest V3.
- **Manipulação via Web Streams e Blobs:** Processamento de arquivos diretamente na memória local do navegador.

---

## 📁 Estrutura de Pastas

```text
extensao_Desk-Admin/
├── manifest.json                     # Manifesto da extensão (Manifest V3, sidePanel, storage)
├── README.md                         # Documentação e instruções de uso
├── src/
│   ├── background/
│   │   └── background.js             # Service Worker de ciclo de vida e menu de contexto
│   ├── popup/
│   │   ├── popup.html                # Popup rápido da extensão
│   │   ├── popup.css                 # Estilos do popup
│   │   └── popup.js                  # Integração com storage e atalho para o painel lateral
│   ├── sidepanel/
│   │   ├── sidepanel.html            # Estrutura principal do painel lateral
│   │   ├── sidepanel.css             # Estilos responsivos para sidepanel
│   │   └── sidepanel.js              # Controlador do visualizador e manipulador de documentos
│   ├── utils/
│   │   ├── storage.js                # Abstração de chrome.storage.local
│   │   ├── formatters.js             # Formatação de bytes, datas e contadores de texto
│   │   ├── redactor.js               # Motor de anonimização LGPD (CPF, CNPJ, E-mail, Telefone, RG)
│   │   └── file-handlers.js          # Leitura de Streams, Blobs, Canvas e Download seguro
│   └── assets/
│       └── icons/
│           └── generate-icons.js     # Script auxiliar para geração de ícones PNG
```

---

## 🚀 Como Carregar no Google Chrome

1. Abra o Google Chrome e acesse: `chrome://extensions/`
2. Ative a opção **Modo do desenvolvedor** no canto superior direito.
3. Clique em **Carregar sem compactação** (*Load unpacked*).
4. Selecione esta pasta raiz (`extensao_Desk-Admin`).
5. A extensão estará instalada! Você pode abrir o painel lateral:
   - Clicando no ícone do **Desk-Admin** na barra de ferramentas e selecionando **"Abrir Painel Lateral"**.
   - Ou clicando com o botão direito em qualquer página e escolhendo **"Abrir Desk-Admin no Painel Lateral"**.

---

## 🛠️ Recursos do Protótipo Inicial

1. **Importação Flexível (Drag & Drop):**
   - Arraste ou selecione arquivos: **PDF, TXT, CSV, JSON, Markdown e Imagens (PNG/JPG)**.
   - Botão **"🧪 Carregar Exemplo (RH/LGPD)"** para testar as ferramentas instantaneamente sem precisar buscar um arquivo.
   - Botão **"📝 Novo Texto"** para criar um documento em branco na hora.

2. **Ferramentas de Higienização & Anonimização LGPD:**
   - Detecção e substituição automática de dados pessoais sensíveis:
     - CPF (`[CPF_OMITIDO]`)
     - CNPJ (`[CNPJ_OMITIDO]`)
     - E-mails (`[EMAIL_OMITIDO]`)
     - Telefones fixos e celulares com DDD (`[TELEFONE_OMITIDO]`)
     - RG (`[RG_OMITIDO]`)
   - Busca e substituição direta com suporte a Regex.

3. **Formatadores e Transformadores de Texto:**
   - Conversão rápida para MAIÚSCULAS, minúsculas e Formato Título.
   - Limpeza de espaços duplos e linhas em branco excedentes.
   - Formatação e minificação de arquivos JSON com validação de sintaxe.
   - Visualização alternável de CSV (Tabela interativa segura vs. Editor de texto puro).

4. **Manipulação de Imagens e Documentos Digitalizados:**
   - Rotação 90° para esquerda e direita.
   - Filtro de digitalização em Preto & Branco / Escala de Cinza e inversão de cores.
   - Processamento direto no HTML5 Canvas.

5. **Visualizador Seguro de PDF:**
   - Embutido via Blob URL no iframe nativo do navegador.

6. **Área de Parecer / Anotações do Documento:**
   - Bloco de notas administrativo com persistência local em `chrome.storage.local`.
