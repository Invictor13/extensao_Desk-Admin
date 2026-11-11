# Registro de Achados Abertos e Defasagem Documental (*Doc Drift*)

- **Classe Epistêmica:** `DERIVED_DOC` (Memória Operacional de pendências verificadas empiricamente)
- **Domínio:** `.antigravity/memory/`
- **Fontes Primárias Vinculadas:** [README.md](../../README.md), [`.gitignore`](../../.gitignore), [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md)

---

## 1. Histórico e Estado de Alertas de *Doc Drift* (Documentação vs. Código Real)

| ID | Arquivo Afetado | Evidência Empírica da Divergência | Ação Executada / Verificação | Status |
| :---: | :--- | :--- | :--- | :---: |
| **DRIFT-01** | [README.md](../../README.md#L122-L190) | A árvore de pastas em `README.md` descrevia a arquitetura da `PR01` (`src/popup/*` e `src/sidepanel/sidepanel.js`), omitindo o entrypoint real [src/sidepanel/main.js](../../src/sidepanel/main.js), os 4 módulos em `src/sidepanel/modules/`, os serviços em `src/services/pdf/` e as bibliotecas em `src/vendor/`. | Árvore de diretórios reescrita na `PR05` (`bb233d45`) e refinada na `PR06` com a classificação `CONFIRMED_INACTIVE` / `DEV_OFFLINE_UTILITY`, em total paridade com [architecture-map.md](../knowledge/architecture-map.md). | **RESOLVIDO (PR05 — `bb233d45`)** |
| **DRIFT-02** | [README.md](../../README.md#L35-L94) | As seções funcionais de `README.md` afirmavam que o PDF era visualizado via *"iframe nativo"* e citavam *"Área de Parecer / Anotações"*, substituídos pela Bancada de PDF (`PDF.js` + `pdf-lib`) na `PR02`. | Lista de recursos e arquitetura funcional sincronizadas na `PR05` (`bb233d45`) com os 4 modos atuais (`pdf`, `converter`, `text`, `images`). | **RESOLVIDO (PR05 — `bb233d45`)** |
| **DRIFT-03** | [active-context.md](active-context.md), [pr-catalog.md](../knowledge/pr-catalog.md), [product-and-governance-roadmap.md](../roadmap/product-and-governance-roadmap.md) e [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md) | Após o commit da `PR05` (`bb233d45`), os documentos de memória/catálogo ainda apontavam a `PR05` como entrega em curso e o link de `checkPendingImports()` em `orphan-candidates-registry.md` apontava para `#L112-L126` em vez de `#L141-L154`. | Sincronização completa pós-`PR05` executada na `PR06` e âncora corrigida para [text-controller.js](../../src/sidepanel/modules/text-lgpd/text-controller.js#L141-L154). | **RESOLVIDO (PR06)** |

---

## 2. Pendências Técnicas e de Higiene de Repositório Identificadas

| ID | Escopo | Descrição Verificada | Ação Executada / Condição para PR Futura | Status |
| :---: | :--- | :--- | :--- | :---: |
| **PEND-01** | Arquivos Órfãos e Consumidor Residual em `src/` | Os 4 arquivos legados inativos (`src/sidepanel/sidepanel.js` e `src/popup/*`) foram fisicamente removidos do repositório sob autorização de Victor na `PR07` (`chore/pr07-controlled-legacy-cleanup`). O consumidor residual `checkPendingImports()` em `text-controller.js` e sua chamada em `main.js` foram cirurgicamente excluídos, com preservação estrita do utilitário `src/assets/icons/generate-icons.js`. | Exclusão física limpa executada na `PR07`, sem alteração em `manifest.json` ou dependências. | **RESOLVIDO (PR07)** |
| **PEND-02** | Raiz do Repositório ([`.gitignore`](../../.gitignore)) e Precedência DLP (`VETO-LEX-PR06-01`) | `.gitignore` criado na `PR05` (`bb233d45`), porém continha desnegações finais (`!src/**` e `!.antigravity/**`) que anulavam o bloqueio de segredos e artefatos sensíveis dentro de `src/` e `.antigravity/`. | Saneado na `PR06` com arquitetura *DLP-first* (remoção de `!src/**` e `!.antigravity/**`), comprovado empiricamente via `git check-ignore -v --no-index` com 100% de bloqueio para 20 caminhos sensíveis aninhados e 100% de preservação dos arquivos legítimos do projeto. | **RESOLVIDO (Criado na PR05 — `bb233d45` / Hardened DLP-First na PR06)** |

---

## 3. Registro de Achados de Qualidade, UX e Rigor dos Agentes (*QA Findings*)

| ID | Data / Origem | Diagnóstico Crítico (Reprovação por Victor) | Ação Corretiva Mandatória (PR 9.1) | Status |
| :---: | :---: | :--- | :--- | :---: |
| **FINDING-QA-PR09-01** | 2026-11-10 (Victor) | **Falha Grave de Controle de Qualidade Visual e Ergonômica:**<br>1. **Poluição Textual Extrema:** Caixas de aviso burocráticas exibindo termos técnicos internos (`/Link`, anotações, notas de rodapé soltas).<br>2. **Desorganização de Botões:** Toolbar fragmentada em 3 linhas desconexas ocupando altura útil excessiva.<br>3. **Miniaturas Poluídas:** Cards com 6 botões espremidos (`◀ ↺ 🔍 ↻ ▶ ✕`), dot-grid dentro do card e área de visualização reduzida.<br>4. **Rótulos Falsos de Compactação:** Presets com valores arbitrários em MB (`< 3 MB`) conflitantes com arquivos menores (ex.: 511 KB).<br>5. **Confinamento em Janela Estreita:** Falta de suporte a Tela Cheia (Aba Completa) para operações ricas de bancada. | **PR 9.1 — Reformulação Visual Radical:**<br>- Eliminação de caixas de texto burocráticas.<br>- Barra de ferramentas unificada em uma única linha elegante.<br>- Cards limpos com foco na folha de papel, ações em hover e duplo-clique para lupa.<br>- Presets padronizados: Máxima, Alta, Média, Baixa com estimativa dinâmica real em KB/MB baseada no documento importado.<br>- Botão de "Tela Cheia / Abrir em Aba Completa" para uso de 100% do monitor. | **RESOLVIDO EM PR 9.1 (Superado por QA-02)** |
| **FINDING-QA-PR09-02** | 2026-11-10 (Victor) | **Falhas Críticas de Escala, Ciclo de Vida da HUD e Jargão de IA:**<br>1. **Micro-elementos e Fontes Diminutas:** Falha de escala ergonômica em Tela Cheia; fontes (10-11px), botões e miniaturas ficaram pequenos e amontoados à esquerda com vasta área em branco.<br>2. **Duas Instâncias Abertas em Tela Cheia:** Clicar em "Tela Cheia" abria nova aba mas mantinha a barra lateral aberta consumindo espaço da tela.<br>3. **Jargão Visual de IA:** Uso de cards com LED luminoso ("Módulo PDF" com ponto pulsante vermelho), estética artificial e desnecessária.<br>4. **Aviso de Fidelidade Invasivo na Mesa:** Caixa de aviso estática rosa acima do botão de exportar causando poluição visual e ansiedade; a compactação deve ter um pop-up modal dedicado com animação de progresso, aviso conciso e botão de download. | **PR 9.2 — Escala Desktop Profissional, Limpeza de Jargões e Modal de Exportação:**<br>- Escalonamento responsivo de tipografia (13.5px-18px), botões (36-44px) e cartões de página (220-250px) preenchendo harmonicamente o monitor.<br>- Fechamento automático da barra lateral (`window.close()`) ao abrir Tela Cheia e supressão dos botões redundantes na aba.<br>- Remoção integral de todos os badges com LEDs/dots luminosos em todos os módulos.<br>- Criação de Pop-up Modal dedicado para o fluxo de compactação (Confirmação ➔ Progresso com animação ➔ Concluído com botão de download). | **RESOLVIDO (PR 9.2 — Implementação Concluída / Aguardando Homologação)** |


