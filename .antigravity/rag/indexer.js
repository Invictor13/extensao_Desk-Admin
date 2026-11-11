/**
 * DESK-ADMIN — Motor de Indexação Determinística RAG Local (PR14)
 * 
 * Execução 100% Client-Side / Local (Node.js ESM)
 * Restrições Pétreas:
 * - 0 dependências externas (usa apenas APIs nativas node:fs, node:path, node:crypto)
 * - 0 requisições de rede ou telemetria (100% offline)
 * - Trava mandatória DLP (rejeição automática de transcripts, dados de teste e .git)
 * - Índice determinístico reconstruível (RECONSTRUCTIBLE_INDEX)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Stopwords para filtragem léxica (Português & Inglês administrativo)
const STOPWORDS = new Set([
  'de', 'a', 'o', 'que', 'e', 'do', 'da', 'em', 'um', 'para', 'com', 'nao', 'não',
  'uma', 'os', 'no', 'se', 'na', 'por', 'mais', 'as', 'dos', 'como', 'mas', 'ao',
  'ele', 'das', 'sua', 'seu', 'suas', 'seus', 'ou', 'quando', 'muito', 'nos', 'ja',
  'já', 'eu', 'tambem', 'também', 'so', 'só', 'pelo', 'pela', 'ate', 'até', 'isso',
  'ela', 'entre', 'depois', 'sem', 'mesmo', 'aos', 'ter', 'seus', 'quem', 'nas',
  'me', 'esse', 'eles', 'estao', 'estão', 'voce', 'você', 'tinha', 'foram', 'essa',
  'num', 'nem', 'suas', 'meu', 'as', 'minha', 'numa', 'pelos', 'elas', 'qual',
  'the', 'and', 'to', 'of', 'in', 'is', 'for', 'that', 'on', 'with', 'as', 'this',
  'by', 'at', 'an', 'be', 'are', 'from', 'or', 'it'
]);

// Allowlist de diretórios e arquivos canônicos de governança e conhecimento
const ALLOWED_PATHS = [
  '.antigravity/core',
  '.antigravity/rules',
  '.antigravity/agents',
  '.antigravity/orchestration',
  '.antigravity/knowledge',
  '.antigravity/memory',
  '.antigravity/roadmap',
  '.antigravity/evaluations',
  '.antigravity/templates',
  'AGENTS.md',
  'README.md'
];

// Blacklist estrita e trava DLP (Veto LEX)
const BLACKLIST_PATTERNS = [
  /\.git[\\/]/i,
  /transcript.*\.jsonl$/i,
  /\.system_generated/i,
  /brain[\\/]/i,
  /node_modules/i,
  /\.env(\..+)?$/i,
  /\.log$/i,
  /\.(png|jpg|jpeg|gif|webp|avif|ico|pdf|zip|rar|tar|gz|exe|dll)$/i,
  /scratch[\\/]/i
];

/**
 * Localiza a raiz do repositório subindo diretórios
 */
export function findRepoRoot(startDir = __dirname) {
  let current = path.resolve(startDir);
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(current, 'AGENTS.md')) || fs.existsSync(path.join(current, '.antigravity'))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.resolve(startDir, '../..');
}

/**
 * Tokeniza texto removendo pontuação, normalizando para minúsculas e eliminando stopwords
 */
export function tokenize(text) {
  if (!text) return [];
  const words = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove diacríticos para busca unificada
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/);

  return words.filter(w => w.length > 2 && !STOPWORDS.has(w));
}

/**
 * Validação mandatória DLP contra vazamento de PII no índice
 */
function checkDlpSanitization(chunkContent, filePath) {
  const piiChecks = [
    { name: 'CPF_REAL', regex: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/ },
    { name: 'CNPJ_REAL', regex: /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/ },
    { name: 'SENHA_EXPOSTA', regex: /Senha\s*(?:de\s*acesso)?:\s*[^\s[\]]+/i }
  ];

  for (const check of piiChecks) {
    if (check.regex.test(chunkContent)) {
      // Ignora apenas se estiver em formato de máscara deliberada (ex: [CPF_OMITIDO])
      if (!chunkContent.includes('_OMITIDO') && !chunkContent.includes('████') && !chunkContent.includes('••••')) {
        return { valid: false, rule: check.name };
      }
    }
  }
  return { valid: true };
}

/**
 * Varre recursivamente arquivos respeitando Allowlist e Blacklist
 */
function collectFiles(rootDir) {
  const collected = [];

  for (const item of ALLOWED_PATHS) {
    const fullItemPath = path.join(rootDir, item);
    if (!fs.existsSync(fullItemPath)) continue;

    const stat = fs.statSync(fullItemPath);
    if (stat.isFile()) {
      if (!isBlacklisted(fullItemPath)) collected.push(fullItemPath);
    } else if (stat.isDirectory()) {
      scanDirectory(fullItemPath, collected);
    }
  }

  return collected;
}

function scanDirectory(dir, list) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (isBlacklisted(fullPath)) continue;

    if (entry.isDirectory()) {
      scanDirectory(fullPath, list);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      list.push(fullPath);
    }
  }
}

function isBlacklisted(filePath) {
  return BLACKLIST_PATTERNS.some(regex => regex.test(filePath));
}

/**
 * Fragmenta documento Markdown em blocos lógicos estruturados baseados em títulos
 */
function chunkMarkdownFile(filePath, rootDir) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split(/\r?\n/);
  const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');

  const chunks = [];
  let currentHeader = path.basename(filePath, '.md');
  let currentBreadcrumb = [currentHeader];
  let currentLines = [];
  let chunkStartLine = 1;
  let chunkIdx = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const headerMatch = line.match(/^(#{1,4})\s+(.+)$/);

    if (headerMatch) {
      // Salva chunk anterior se tiver conteúdo substancial
      if (currentLines.length > 0) {
        const chunkText = currentLines.join('\n').trim();
        if (chunkText.length > 20) {
          chunks.push(createChunkObject({
            relPath,
            filePath,
            chunkIdx: chunkIdx++,
            title: currentHeader,
            breadcrumb: currentBreadcrumb.join(' > '),
            startLine: chunkStartLine,
            endLine: i,
            content: chunkText
          }));
        }
      }

      // Novo cabeçalho
      const level = headerMatch[1].length;
      const title = headerMatch[2].replace(/[#*`]/g, '').trim();
      currentHeader = title;

      if (level === 1) {
        currentBreadcrumb = [title];
      } else if (level === 2) {
        currentBreadcrumb = [currentBreadcrumb[0] || path.basename(filePath), title];
      } else {
        currentBreadcrumb = [currentBreadcrumb[0] || path.basename(filePath), currentBreadcrumb[1] || '', title].filter(Boolean);
      }

      currentLines = [line];
      chunkStartLine = i + 1;
    } else {
      currentLines.push(line);
    }
  }

  // Último chunk
  if (currentLines.length > 0) {
    const chunkText = currentLines.join('\n').trim();
    if (chunkText.length > 20) {
      chunks.push(createChunkObject({
        relPath,
        filePath,
        chunkIdx: chunkIdx++,
        title: currentHeader,
        breadcrumb: currentBreadcrumb.join(' > '),
        startLine: chunkStartLine,
        endLine: lines.length,
        content: chunkText
      }));
    }
  }

  return chunks;
}

function createChunkObject({ relPath, filePath, chunkIdx, title, breadcrumb, startLine, endLine, content }) {
  const tokens = tokenize(title + ' ' + breadcrumb + ' ' + content);
  const termFreq = {};
  for (const t of tokens) {
    termFreq[t] = (termFreq[t] || 0) + 1;
  }

  return {
    id: `${relPath}#chunk-${chunkIdx}`,
    file: relPath,
    fullPath: filePath,
    title,
    breadcrumb,
    startLine,
    endLine,
    content,
    tokensCount: tokens.length,
    termFreq
  };
}

/**
 * Constrói o índice determinístico com frequências de termos para BM25
 */
export function buildIndex(rootDir = findRepoRoot()) {
  const startTime = Date.now();
  const files = collectFiles(rootDir);
  const chunks = [];
  const docFreq = {};
  let totalTokensAcrossDocs = 0;
  let dlpAuditViolations = 0;

  for (const file of files) {
    const fileChunks = chunkMarkdownFile(file, rootDir);
    for (const chunk of fileChunks) {
      // Validação DLP mandatória
      const dlp = checkDlpSanitization(chunk.content, chunk.file);
      if (!dlp.valid) {
        dlpAuditViolations++;
        console.warn(`[AVISO DLP] PII potencial detectada em ${chunk.file} (${dlp.rule}). Ignorando chunk.`);
        continue;
      }

      chunks.push(chunk);
      totalTokensAcrossDocs += chunk.tokensCount;

      // Frequência de documento (DF)
      const seenTermsInDoc = new Set(Object.keys(chunk.termFreq));
      for (const term of seenTermsInDoc) {
        docFreq[term] = (docFreq[term] || 0) + 1;
      }
    }
  }

  const avgDocLength = chunks.length > 0 ? (totalTokensAcrossDocs / chunks.length) : 0;
  const elapsedMs = Date.now() - startTime;

  const indexData = {
    metadata: {
      generator: 'Desk-Admin Local RAG Indexer (PR14)',
      version: '1.0.0',
      epistemicClass: 'RECONSTRUCTIBLE_INDEX',
      generatedAt: new Date().toISOString(),
      rootDir: rootDir.replace(/\\/g, '/'),
      totalFiles: files.length,
      totalChunks: chunks.length,
      totalVocabulary: Object.keys(docFreq).length,
      avgDocLength: Number(avgDocLength.toFixed(2)),
      buildTimeMs: elapsedMs,
      dlpStatus: dlpAuditViolations === 0 ? 'PASS' : 'WARNING'
    },
    docFreq,
    chunks
  };

  const outputPath = path.join(rootDir, '.antigravity', 'rag', 'knowledge-index.json');
  fs.writeFileSync(outputPath, JSON.stringify(indexData, null, 2), 'utf-8');

  return {
    outputPath,
    ...indexData.metadata
  };
}

// Execução direta via CLI: `node .antigravity/rag/indexer.js`
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const root = process.argv[2] || findRepoRoot();
  console.log(`[RAG-INDEXER] Indexando base documental canônica em: ${root}`);
  const result = buildIndex(root);
  console.log(`[RAG-INDEXER] Concluído em ${result.buildTimeMs}ms:`);
  console.log(`              - Arquivos: ${result.totalFiles}`);
  console.log(`              - Chunks estruturados: ${result.totalChunks}`);
  console.log(`              - Vocabulário único: ${result.totalVocabulary} termos`);
  console.log(`              - Auditoria DLP: ${result.dlpStatus}`);
  console.log(`              - Salvo em: ${result.outputPath}`);
}

