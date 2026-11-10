# Registro de Achados Abertos e Defasagem Documental (*Doc Drift*)

- **Classe Epistêmica:** `DERIVED_DOC` (Memória Operacional de pendências verificadas empiricamente)
- **Domínio:** `.antigravity/memory/`
- **Fontes Primárias Vinculadas:** [README.md](../../README.md), [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md)

---

## 1. Alertas Ativos de *Doc Drift* (Documentação vs. Código Real)

| ID | Arquivo Afetado | Evidência Empírica da Divergência | Ação Recomendada (Aguardando PR Futura Autorizada) | Status |
| :---: | :--- | :--- | :--- | :---: |
| **DRIFT-01** | [README.md](../../README.md#L16-L39) | A árvore de pastas em `README.md` ainda descreve a arquitetura da `PR01` (`src/popup/*` e `src/sidepanel/sidepanel.js`), omitindo o entrypoint real [src/sidepanel/main.js](../../src/sidepanel/main.js), os 4 módulos em `src/sidepanel/modules/`, os serviços em `src/services/pdf/` e as bibliotecas em `src/vendor/`. | Atualizar `README.md` em PR futura dedicada à documentação externa do repositório, alinhando-o com [architecture-map.md](../knowledge/architecture-map.md). | **ABERTO** |
| **DRIFT-02** | [README.md](../../README.md#L82-L86) | As seções 5 e 6 de `README.md` afirmam que o PDF é visualizado via *"iframe nativo"* e citam *"Área de Parecer / Anotações"*, que pertenciam ao controlador legado `sidepanel.js` e foram substituídos pela Bancada de PDF (`PDF.js` + `pdf-lib`) na `PR02`. | Sincronizar a lista de recursos do `README.md` com os 4 modos atuais (`pdf`, `converter`, `text`, `images`). | **ABERTO** |

---

## 2. Pendências Técnicas e de Higiene de Repositório Identificadas

| ID | Escopo | Descrição Verificada | Ação Recomendada | Status |
| :---: | :--- | :--- | :--- | :---: |
| **PEND-01** | Candidatos a Órfãos em `src/` | 5 arquivos permanecem classificados como `ORPHAN_CANDIDATE` em [orphan-candidates-registry.md](../knowledge/orphan-candidates-registry.md): `src/sidepanel/sidepanel.js`, `src/popup/popup.html`, `src/popup/popup.css`, `src/popup/popup.js` e `src/assets/icons/generate-icons.js`. | Executar investigação empírica (`CODIUM` + `REX`) em PR futura para decidir sobre migração de funções residuais (`btn-load-sample` / `popup_scratchpad`) antes de eventual transição para `CONFIRMED_INACTIVE`. | **ABERTO** |
| **PEND-02** | Raiz do Repositório (`.gitignore`) | Confirmado via inspeção direta que não há arquivo `.gitignore` na raiz do repositório. | Avaliar criação de `.gitignore` padrão em PR futura para prevenir versionamento acidental de artefatos temporários de sistema operacional ou IDE. | **ABERTO** |

