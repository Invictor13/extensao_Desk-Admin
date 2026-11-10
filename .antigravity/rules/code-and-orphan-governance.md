# Governança de Código Client-Side e Ciclo de Vida de Arquivos Órfãos

- **Classe Epistêmica:** `SOURCE_OF_TRUTH`
- **Domínio:** `.antigravity/rules/`
- **Fontes Primárias Vinculadas:** [manifest.md](manifest.md), [03-codium-architect.md](../agents/03-codium-architect.md), [05-rex-knowledge.md](../agents/05-rex-knowledge.md#L34), [constitution.md](../orchestration/constitution.md#L34-L36)

---

## 1. Relação Constitucional com `.antigravity/rules/manifest.md`

O arquivo [.antigravity/rules/manifest.md](manifest.md) é o documento fundador imutável de regras técnicas do projeto. Este documento complementa `manifest.md` consolidando as diretrizes arquiteturais de [03-codium-architect.md](../agents/03-codium-architect.md#L10-L21) e a governança de arquivos órfãos de [constitution.md](../orchestration/constitution.md#L34-L36), sem substituir ou alterar uma única linha de `manifest.md`.

---

## 2. Matriz de Adequação Tecnológica Client-Side (Diretriz CODIUM)

Conforme estabelecido em [03-codium-architect.md](../agents/03-codium-architect.md#L10-L15), a escolha tecnológica dentro de `src/` obedece ao critério de parcimônia e adequação:

1. **APIs Nativas do Navegador (`FileReader`, `<canvas>`, `DOM`, `TextEncoder`):** Preferenciais para leitura de texto/CSV/JSON, higienização regex LGPD e transformações diretas de imagem.
2. **Blobs, `ArrayBuffer` e `Uint8Array` Isolados (`cloneBytes`):** Padrão para representação de documentos em memória, evitando que a transferência (*detach*) de `ArrayBuffer` para o Web Worker do PDF.js corrompa o buffer original ([src/utils/file-handlers.js](../../src/utils/file-handlers.js#L48-L62)).
3. **Web Workers e Caminho Assíncrono em Chunks (`yieldToEventLoop`):** Obrigatórios para proteger a thread principal do Side Panel durante renderização de miniaturas (`MAX_CONCURRENT_RENDERS = 2` em [src/sidepanel/modules/pdf-workbench/pdf-thumbnails.js](../../src/sidepanel/modules/pdf-workbench/pdf-thumbnails.js#L12)) e compressão/rasterização de múltiplas páginas ([src/services/pdf/pdf-compressor.js](../../src/services/pdf/pdf-compressor.js#L24-L32)).
4. **Web Streams e WebAssembly (Wasm):** Utilizados quando houver benefício técnico comprovado ou necessidade de processamento incremental, sem imposição artificial em operações onde JS/ES Modules locais (`pdf-lib`, `PDF.js`) atendem com menor sobrecarga.

---

## 3. Protocolo Formal de Governança sobre Candidatos a Órfãos (`ORPHAN_CANDIDATE`)

Conforme a Regra Constitucional 3.5 ([constitution.md](../orchestration/constitution.md#L34-L36)):

1. **Definição de Alcance (*Reachability*):** Todo arquivo em `src/` é avaliado a partir dos entrypoints declarados em [manifest.json](../../manifest.json):
   - Service Worker: `src/background/background.js`
   - Side Panel HTML: `src/sidepanel/sidepanel.html` (que carrega `src/vendor/pdflib/pdf-lib.min.js` e `src/sidepanel/main.js`)
   - Ícones: `src/assets/icons/icon16.png`, `icon48.png`, `icon128.png`
2. **Estágio 1 — `ORPHAN_CANDIDATE` (Classificação Preliminar Segura):**
   - Qualquer arquivo presente em `src/` que não seja importado estática ou dinamicamente a partir dos entrypoints ativos de `manifest.json` deve ser registrado em [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md) exclusivamente como **`ORPHAN_CANDIDATE`**.
   - Nenhum arquivo `ORPHAN_CANDIDATE` pode ser considerado descartável ou excluído sem investigação empírica completa.
3. **Estágio 2 — `CONFIRMED_INACTIVE` (Exige Tripla Validação):**
   - A mudança de status de `ORPHAN_CANDIDATE` para `CONFIRMED_INACTIVE` exige cumulativamente:
     1. Verificação estática e de runtime pelo **CODIUM** comprovando que nenhuma funcionalidade ativa ou pendente de migração depende do arquivo.
     2. Parecer histórico do **REX** documentando em qual PR o arquivo foi substituído e se resta código útil não migrado.
     3. Deliberação do **OKAMI** e autorização expressa de **Victor**.
4. **Estágio 3 — Arquivamento ou Remoção:** Somente arquivos `CONFIRMED_INACTIVE` com autorização explícita de **Victor** em PR dedicada podem ser removidos do repositório.

