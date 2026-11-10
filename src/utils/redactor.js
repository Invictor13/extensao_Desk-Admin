/**
 * Desk-Admin - Redactor Utility (LGPD / Privacidade de Dados)
 * 100% Client-Side. Executa higienização e anonimização de dados pessoais
 * sensíveis em documentos sem qualquer tráfego para servidores externos.
 */

export const LGPD_PATTERNS = {
  cpf: {
    label: 'CPF',
    regex: /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g,
    mask: '[CPF_OMITIDO]'
  },
  cnpj: {
    label: 'CNPJ',
    regex: /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g,
    mask: '[CNPJ_OMITIDO]'
  },
  email: {
    label: 'E-mail',
    regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
    mask: '[EMAIL_OMITIDO]'
  },
  phone: {
    label: 'Telefone',
    regex: /(?:\+?55\s?)?(?:\(?0?[1-9]{2}\)?\s?)?(?:9\s?\d{4}[-.\s]?\d{4}|\d{4}[-.\s]?\d{4})\b/g,
    mask: '[TELEFONE_OMITIDO]'
  },
  rg: {
    label: 'RG',
    regex: /\b\d{1,2}\.?\d{3}\.?\d{3}-?[0-9Xx]\b/g,
    mask: '[RG_OMITIDO]'
  }
};

/**
 * Anonimiza um texto aplicando máscaras sobre dados sensíveis de acordo com regras LGPD
 * @param {string} text Texto a anonimizar
 * @param {Object} options Configuração dos itens a anonimizar { cpf: true, cnpj: true, email: true, phone: true, rg: true }
 * @returns {{ sanitizedText: string, stats: Record<string, number>, totalRedacted: number }}
 */
export function redactSensitiveData(text, options = { cpf: true, cnpj: true, email: true, phone: true, rg: true }) {
  if (!text) {
    return { sanitizedText: '', stats: {}, totalRedacted: 0 };
  }

  let sanitized = text;
  const stats = {};
  let totalRedacted = 0;

  for (const [key, rule] of Object.entries(LGPD_PATTERNS)) {
    if (options[key]) {
      // Criar nova instância do regex para reiniciar lastIndex
      const regex = new RegExp(rule.regex.source, rule.regex.flags);
      const matches = sanitized.match(regex);
      const count = matches ? matches.length : 0;
      stats[rule.label] = count;
      totalRedacted += count;

      if (count > 0) {
        sanitized = sanitized.replace(regex, rule.mask);
      }
    }
  }

  return {
    sanitizedText: sanitized,
    stats,
    totalRedacted
  };
}

/**
 * Realiza busca e substituição textual segura no conteúdo
 * @param {string} text Texto original
 * @param {string} findStr Termo a buscar
 * @param {string} replaceStr Termo substituto
 * @param {boolean} caseSensitive Diferenciar maiúsculas/minúsculas
 * @param {boolean} useRegex Tratar findStr como expressão regular
 * @returns {{ resultText: string, replacementsCount: number, error?: string }}
 */
export function findAndReplace(text, findStr, replaceStr, caseSensitive = false, useRegex = false) {
  if (!text || !findStr) {
    return { resultText: text || '', replacementsCount: 0 };
  }

  try {
    let regex;
    if (useRegex) {
      regex = new RegExp(findStr, caseSensitive ? 'g' : 'gi');
    } else {
      const escaped = findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      regex = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
    }

    const matches = text.match(regex);
    const count = matches ? matches.length : 0;
    const resultText = text.replace(regex, replaceStr);

    return { resultText, replacementsCount: count };
  } catch (err) {
    return { resultText: text, replacementsCount: 0, error: err.message };
  }
}

