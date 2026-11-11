/**
 * DESK-ADMIN — Motor de Busca Semântica Local RAG (PR14)
 * 
 * Execução 100% Client-Side / Local (Node.js ESM)
 * Algoritmo: Okapi BM25 com Ponderação Hierárquica e Heurística de Títulos
 * Formato: CLI de Alta Densidade com Links Clicáveis no Padrão do Sistema
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findRepoRoot, tokenize, buildIndex } from './indexer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Constantes Okapi BM25
const BM25_K1 = 1.2;
const BM25_B = 0.75;

/**
 * Carrega o índice do disco ou dispara a indexação caso ainda não exista
 */
export function loadOrBuildIndex(rootDir = findRepoRoot()) {
  const indexPath = path.join(rootDir, '.antigravity', 'rag', 'knowledge-index.json');
  if (!fs.existsSync(indexPath)) {
    console.log('[RAG-SEARCH] Índice não encontrado. Construindo índice pela primeira vez...');
    buildIndex(rootDir);
  }
  const raw = fs.readFileSync(indexPath, 'utf-8');
  return JSON.parse(raw);
}

/**
 * Calcula score Okapi BM25 para um chunk em relação a uma lista de tokens da consulta
 */
function scoreChunk(chunk, queryTokens, docFreq, totalDocs, avgDocLength, rawQuery) {
  let score = 0;
  const chunkLength = chunk.tokensCount || 1;
  const normalizedContent = chunk.content.toLowerCase();

  // Bônus de frase exata (se a busca contiver múltiplas palavras)
  if (queryTokens.length > 1 && normalizedContent.includes(rawQuery.toLowerCase())) {
    score += 5.0;
  }

  for (const token of queryTokens) {
    const f = chunk.termFreq[token] || 0;
    if (f === 0) continue;

    const n = docFreq[token] || 1;
    // Okapi BM25 IDF
    const idf = Math.log(1 + (totalDocs - n + 0.5) / (n + 0.5));

    // Term Frequency com saturação e penalidade de tamanho de documento
    const tfNumerator = f * (BM25_K1 + 1);
    const tfDenominator = f + BM25_K1 * (1 - BM25_B + BM25_B * (chunkLength / avgDocLength));
    let termScore = idf * (tfNumerator / tfDenominator);

    // Bônus por ocorrência no Título da Seção ou Breadcrumb
    const normalizedTitle = (chunk.title + ' ' + chunk.breadcrumb).toLowerCase();
    if (normalizedTitle.includes(token)) {
      termScore *= 2.5;
    }

    // Bônus se o nome do arquivo refletir o termo (ex: "manifest", "lex", "lgpd")
    if (chunk.file.toLowerCase().includes(token)) {
      termScore *= 1.5;
    }

    score += termScore;
  }

  return score;
}

/**
 * Extrai o melhor snippet contextual (2-3 linhas) destacando termos
 */
function extractSnippet(content, queryTokens, maxLines = 3) {
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length <= maxLines) return lines.join(' ');

  let bestLineIdx = 0;
  let maxMatches = -1;

  for (let i = 0; i < lines.length; i++) {
    const lineLower = lines[i].toLowerCase();
    let matches = 0;
    for (const t of queryTokens) {
      if (lineLower.includes(t)) matches++;
    }
    if (matches > maxMatches) {
      maxMatches = matches;
      bestLineIdx = i;
    }
  }

  const start = Math.max(0, bestLineIdx - 1);
  const end = Math.min(lines.length, start + maxLines);
  const snippet = lines.slice(start, end).join(' ');

  return snippet.length > 280 ? snippet.slice(0, 277) + '...' : snippet;
}

/**
 * Executa a busca no índice BM25
 */
export function searchKnowledge(query, options = {}) {
  const rootDir = options.rootDir || findRepoRoot();
  const topN = options.top || 5;
  const startTime = Date.now();

  const indexData = loadOrBuildIndex(rootDir);
  const queryTokens = tokenize(query);

  if (queryTokens.length === 0) {
    return {
      query,
      elapsedMs: Date.now() - startTime,
      totalResults: 0,
      results: []
    };
  }

  const { totalChunks, avgDocLength } = indexData.metadata;
  const docFreq = indexData.docFreq;
  const scoredResults = [];

  for (const chunk of indexData.chunks) {
    const score = scoreChunk(chunk, queryTokens, docFreq, totalChunks, avgDocLength, query);
    if (score > 0.1) {
      scoredResults.push({
        score: Number(score.toFixed(2)),
        id: chunk.id,
        file: chunk.file,
        fullPath: chunk.fullPath,
        title: chunk.title,
        breadcrumb: chunk.breadcrumb,
        startLine: chunk.startLine,
        endLine: chunk.endLine,
        snippet: extractSnippet(chunk.content, queryTokens)
      });
    }
  }

  // Ordena por maior score BM25 decrescente
  scoredResults.sort((a, b) => b.score - a.score);
  const topResults = scoredResults.slice(0, topN);
  const elapsedMs = Date.now() - startTime;

  return {
    query,
    elapsedMs,
    totalIndexedChunks: totalChunks,
    totalFound: scoredResults.length,
    results: topResults
  };
}

/**
 * Formatação visual de alta densidade no terminal (Padrão VISIO / OKAMI)
 */
export function formatResultsCli(searchResponse) {
  const { query, elapsedMs, totalFound, totalIndexedChunks, results } = searchResponse;

  const out = [];
  out.push('');
  out.push('================================================================================');
  out.push(` 🔍 DESK-ADMIN | RAG LOCAL AUTÔNOMO (PR14)`);
  out.push(` Consulta: "${query}" | Tempo: ${elapsedMs}ms | Resultados: ${totalFound} (de ${totalIndexedChunks} chunks)`);
  out.push('================================================================================');

  if (results.length === 0) {
    out.push('');
    out.push('  Nenhuma correspondência relevante encontrada para o termo informado.');
    out.push('  Dica: Tente termos como "LGPD", "manifesto", "regras petreas", "bancada", "ADR".');
    out.push('');
    return out.join('\n');
  }

  results.forEach((res, idx) => {
    const rank = idx + 1;
    const fileUrl = `file:///${res.fullPath.replace(/\\/g, '/')}#L${res.startLine}-L${res.endLine}`;
    out.push('');
    out.push(`  [#${rank}] Score: ${res.score}  ➔  ${res.breadcrumb || res.title}`);
    out.push(`       Local: ${res.file} (Linhas ${res.startLine}–${res.endLine})`);
    out.push(`       Âncora: ${fileUrl}`);
    out.push(`       Trecho: "${res.snippet}"`);
  });

  out.push('');
  out.push('--------------------------------------------------------------------------------');
  out.push(' ✅ Consulta 100% Offline | Zero Telemetria | Respeito Estrito à Política DLP');
  out.push('================================================================================');
  out.push('');

  return out.join('\n');
}

// Execução CLI
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const args = process.argv.slice(2);
  const root = findRepoRoot();

  if (args.includes('--rebuild')) {
    console.log('[RAG] Forçando reconstrução do índice...');
    buildIndex(root);
  }

  const queryArgs = args.filter(a => a !== '--rebuild' && a !== '--json' && !a.startsWith('--top'));
  const query = queryArgs.join(' ');

  if (!query) {
    console.log('Uso: node .antigravity/rag/search.js "<consulta de governança ou código>" [--rebuild] [--json] [--top N]');
    console.log('Exemplo: node .antigravity/rag/search.js "regras petreas lgpd client-side"');
    process.exit(0);
  }

  const topArgIdx = args.findIndex(a => a === '--top');
  const top = topArgIdx !== -1 && args[topArgIdx + 1] ? parseInt(args[topArgIdx + 1], 10) : 5;

  const result = searchKnowledge(query, { rootDir: root, top });

  if (args.includes('--json')) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(formatResultsCli(result));
  }
}

