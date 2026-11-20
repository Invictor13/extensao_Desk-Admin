/**
 * Desk-Admin - LGPD DLP (Data Loss Prevention) Engine (PR13 — LEX & CODIUM)
 * Motor avançado de anonimização e higienização de dados pessoais e sensíveis 100% Client-Side.
 *
 * Em conformidade estrita com a Lei Geral de Proteção de Dados (Lei 13.709/2018):
 *  - Art. 5º, I: Dados Pessoais (Nome, CPF, RG, Endereço, Contatos, Data de Nascimento).
 *  - Art. 5º, II: Dados Pessoais Sensíveis e Sigilosos (Dados Bancários, Salários, Senhas e Credenciais).
 *
 * Características:
 *  - Reconhecimento Contextual: identifica campos rotulados em e-mails e relatórios corporativos.
 *  - Parsing defensivo de Links Markdown/HTML sem quebra de sintaxe.
 *  - 4 Estilos de Máscara (Tags Didáticas, Tarja Preta ████, Asteriscos •••• e Confidencial).
 *  - 0 Requisições externas, 0 telemetria (100% Chromium nativo).
 */

export const MASK_STYLES = {
  labels: {
    id: 'labels',
    name: 'Tags Didáticas',
    getMask: (label) => `[${label.toUpperCase()}_OMITIDO]`
  },
  blackout: {
    id: 'blackout',
    name: 'Tarja Preta (Redaction)',
    getMask: () => '████████'
  },
  asterisks: {
    id: 'asterisks',
    name: 'Asteriscos (Ofuscação)',
    getMask: () => '••••••••'
  },
  confidential: {
    id: 'confidential',
    name: 'Confidencial Genérico',
    getMask: () => '[CONFIDENCIAL]'
  }
};

export const LGPD_CATEGORIES = {
  civil: {
    id: 'civil',
    label: 'Identificação Civil',
    desc: 'Nome, CPF, RG, CNH e CNPJ'
  },
  contact: {
    id: 'contact',
    label: 'Contatos & Pessoal',
    desc: 'E-mail, Telefone, WhatsApp e Data de Nascimento'
  },
  address: {
    id: 'address',
    label: 'Endereço & Localização',
    desc: 'Logradouros, Ruas, Bairros, Cidades e CEP'
  },
  financial: {
    id: 'financial',
    label: 'Financeiro & Bancário',
    desc: 'Salário, Dados Bancários, Agência, Conta e PIX'
  },
  credentials: {
    id: 'credentials',
    label: 'Senhas & Credenciais',
    desc: 'Senhas de acesso, PIN, Tokens e Chaves'
  }
};

export const LGPD_PRESETS = {
  all: {
    id: 'all',
    name: 'Anonimização Total',
    desc: 'Ativa proteção completa em todas as 5 categorias.',
    categories: { civil: true, contact: true, address: true, financial: true, credentials: true }
  },
  financial: {
    id: 'financial',
    name: 'Proteção Financeira',
    desc: 'Foco em salários, contas bancárias, agências, PIX e cartões.',
    categories: { civil: false, contact: false, address: false, financial: true, credentials: true }
  },
  credentials: {
    id: 'credentials',
    name: 'Expurgo de Senhas & Login',
    desc: 'Higienização de senhas, credenciais, e-mails de acesso e tokens.',
    categories: { civil: false, contact: true, address: false, financial: false, credentials: true }
  },
  contact: {
    id: 'contact',
    name: 'Contatos & Chamados',
    desc: 'Oculta dados civis, telefones, e-mails e endereços.',
    categories: { civil: true, contact: true, address: true, financial: false, credentials: false }
  }
};

/**
 * Higieniza um texto aplicando regras contextuais e determinísticas de DLP
 * @param {string} text Texto de entrada
 * @param {Object} options Configurações { categories: { civil, contact, address, financial, credentials }, style: 'labels'|'blackout'|'asterisks'|'confidential' }
 * @returns {{ sanitizedText: string, stats: Record<string, number>, totalRedacted: number, findings: Array<{ category: string, label: string, match: string }> }}
 */
export function sanitizeLgpdText(text, options = {}) {
  if (!text || typeof text !== 'string') {
    return { sanitizedText: '', stats: {}, totalRedacted: 0, findings: [] };
  }

  const categories = options.categories || {
    civil: true,
    contact: true,
    address: true,
    financial: true,
    credentials: true
  };

  const styleId = options.style || 'labels';
  const styleConfig = MASK_STYLES[styleId] || MASK_STYLES.labels;
  const getMask = (label) => styleConfig.getMask(label);

  let result = text;
  const stats = {};
  const findings = [];

  const recordFinding = (category, label, matchStr) => {
    stats[label] = (stats[label] || 0) + 1;
    findings.push({ category, label, match: matchStr });
  };

  // Contextual fields run first so generic number rules cannot fragment them.
  // Horizontal whitespace only: never consume a value from the following line.
  const fields = [
    ['credentials', 'Login', 'LOGIN', /\b((?:Usu[aá]rio|Login|Username|User|Identifica[cç][aã]o de acesso)[ \t]*(?::|=)[ \t]*)([^\s,;()<>]+)/gi],
    ['financial', 'Agência', 'AGENCIA', /\b((?:Ag[eê]ncia|Ag\.)[ \t]*(?::|=|n[ºo°]\.?|n[uú]mero)?[ \t]*)(\d{1,6}(?:[.-]?[\dXx])?)(?![\d])/gi],
    ['financial', 'Conta Bancária', 'CONTA', /\b((?:Conta[ \t]+(?:Corrente|Poupan[cç]a|Sal[aá]rio)|Conta|C\/C)[ \t]*(?::|=|n[ºo°]\.?|n[uú]mero)?[ \t]*)(\d[\d.]{0,19}(?:-[\dXx])?)(?![\d])/gi],
    ['civil', 'RG', 'RG', /\b((?:RG|Registro[ \t]+Geral)[ \t]*(?::|=|n[ºo°]\.?)?[ \t]*)((?:[A-Z]{2}[ \t]*-?[ \t]*)?\d{1,2}\.?\d{3}\.?\d{3}(?:-[\dXx])?)(?![\d])/gi],
    ['contact', 'Data de Nascimento', 'DATA_NASCIMENTO', /\b((?:Data[ \t]+de[ \t]+nascimento|Nascimento|Dt\.?[ \t]*Nasc\.?|Nascid[oa][ \t]+em|D\.?N\.?)[ \t]*(?::|=)?[ \t]*)(\d{1,2}[/. -]\d{1,2}[/. -]\d{2,4})(?![\d])/gi],
    ['financial', 'Chave PIX', 'CHAVE_PIX', /\b((?:Chave[ \t]+PIX(?:[ \t]+cadastrad[ao])?|PIX)[ \t]*(?::|=)[ \t]*)([^\s,;()<>]+)/gi]
  ];
  for (const [category, label, mask, pattern] of fields) {
    if (!categories[category]) continue;
    result = result.replace(pattern, (full, prefix, value) => {
      // Leave sentence punctuation outside the mask.
      const clean = value.replace(/\.+$/, '');
      if (!clean) return full;
      recordFinding(category, label, clean);
      return prefix + getMask(mask) + value.slice(clean.length);
    });
  }

  // =========================================================================
  // 1. CREDENCIAIS & SENHAS (Executado antes para evitar que senhas sejam fragmentadas)
  // =========================================================================
  if (categories.credentials) {
    // Senha contextual: "Senha de acesso: Carlos@123456", "Senha: 123", "PIN: 9999", etc.
    const passwordPattern = /(?<=[\b\s]|^)((?:Senha(?:\s+de\s+acesso)?|Password|PIN|Token|Chave\s+de\s+acesso)\s*:\s*)([^\n\r]+)/gi;
    result = result.replace(passwordPattern, (full, prefix, pass) => {
      const cleanPass = pass.trim();
      if (cleanPass) {
        recordFinding('credentials', 'Senha de Acesso', cleanPass);
        return `${prefix}${getMask('SENHA')}`;
      }
      return full;
    });
  }

  // =========================================================================
  // 2. FINANCEIRO & DADOS BANCÁRIOS
  // =========================================================================
  if (categories.financial) {
    // 2.1 Dados Bancários Contextuais: "Dados bancários: Banco 001, Agência 1234, Conta 56789-0"
    const bankDataPattern = /(?<=[\b\s]|^)((?:Dados\s+banc[aá]rios|Conta\s+banc[aá]ria)\s*:\s*)([^\n\r]+)/gi;
    result = result.replace(bankDataPattern, (full, prefix, data) => {
      const cleanData = data.trim();
      if (cleanData) {
        recordFinding('financial', 'Dados Bancários', cleanData);
        return `${prefix}${getMask('DADOS_BANCARIOS')}`;
      }
      return full;
    });

    // 2.2 Salário e Remuneração: "Salário: R$ 7.850,00", "Remuneração: 5000", etc.
    const salaryPattern = /(?<=[\b\s]|^)((?:Sal[aá]rio|Remunera[cç][aã]o|Rendimento|Pro-labore|Honor[aá]rios)\s*:\s*)([^\n\r]+)/gi;
    result = result.replace(salaryPattern, (full, prefix, sal) => {
      const cleanSal = sal.trim();
      if (cleanSal) {
        recordFinding('financial', 'Salário', cleanSal);
        return `${prefix}${getMask('SALARIO')}`;
      }
      return full;
    });

    // 2.4 Cartões de Crédito (16 dígitos com ou sem separador)
    const cardPattern = /\b(?:\d{4}[-\s]?){3}\d{4}\b/g;
    result = result.replace(cardPattern, (match) => {
      recordFinding('financial', 'Cartão de Crédito', match);
      return getMask('CARTAO_CREDITO');
    });

    // 2.5 Valores em Moeda avulsos (ex.: R$ 7.850,00) que não tenham sido capturados pelo salário
    const currencyPattern = /\bR\$\s*[\d.,]+\b/gi;
    result = result.replace(currencyPattern, (match) => {
      recordFinding('financial', 'Valor Monetário', match);
      return getMask('VALOR');
    });
  }

  // =========================================================================
  // 3. ENDEREÇO & LOCALIZAÇÃO
  // =========================================================================
  if (categories.address) {
    // 3.1 Endereço Contextual: "Endereço: Rua das Flores, 123, Centro, Volta Redonda/RJ"
    const addressPattern = /(?<=[\b\s]|^)((?:Endere[cç]o|Logradouro|Resid[eê]ncia|End\.?)\s*:\s*)([^\n\r]+)/gi;
    result = result.replace(addressPattern, (full, prefix, addr) => {
      const cleanAddr = addr.trim();
      if (cleanAddr) {
        recordFinding('address', 'Endereço', cleanAddr);
        return `${prefix}${getMask('ENDERECO')}`;
      }
      return full;
    });

    // 3.2 CEPs avulsos no texto: 12345-678 ou 12345678 rotulado
    const cepPattern = /\b\d{5}[-.]?\d{3}\b/g;
    result = result.replace(cepPattern, (match) => {
      recordFinding('address', 'CEP', match);
      return getMask('CEP');
    });
  }

  // =========================================================================
  // 4. IDENTIFICAÇÃO CIVIL (Nomes, CPF, RG, CNH, CNPJ)
  // =========================================================================
  if (categories.civil) {
    // 4.1 Nome Contextual: "Nome: Okami Ladislau Viana", "Cliente: Carlos Silva", etc.
    const namePattern = /(?<=[\b\s]|^)((?:Nome|Cliente|Titular|Paciente|Funcion[aá]rio|Colaborador|Comprador|Respons[aá]vel)\s*:\s*)([^\n\r,;]+)/gi;
    result = result.replace(namePattern, (full, prefix, nameVal) => {
      const cleanName = nameVal.trim();
      if (cleanName && cleanName.length > 2) {
        recordFinding('civil', 'Nome de Titular', cleanName);
        return `${prefix}${getMask('NOME')}`;
      }
      return full;
    });

    // 4.2 CPF: 123.456.789-00 ou 12345678900 com validação sintática
    const cpfPattern = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;
    result = result.replace(cpfPattern, (match) => {
      recordFinding('civil', 'CPF', match);
      return getMask('CPF');
    });

    // 4.3 RG: 12.345.678-9 ou rotulado
    const rgPattern = /\b\d{1,2}\.?\d{3}\.?\d{3}-?[0-9Xx]\b/g;
    result = result.replace(rgPattern, (match) => {
      recordFinding('civil', 'RG', match);
      return getMask('RG');
    });

    // 4.4 CNPJ: 12.345.678/0001-90
    const cnpjPattern = /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g;
    result = result.replace(cnpjPattern, (match) => {
      recordFinding('civil', 'CNPJ', match);
      return getMask('CNPJ');
    });
  }

  // =========================================================================
  // 5. CONTATOS & DADOS PESSOAIS (Data de Nasc, E-mail, Telefone)
  // =========================================================================
  if (categories.contact) {
    // 5.1 Data de Nascimento Contextual: "Data de nascimento: 12/04/1999"
    const birthPattern = /(?<=[\b\s]|^)((?:Data\s+de\s+nascimento|Nascimento|Dt\.?\s*Nasc\.?|D\.?N\.?)\s*:\s*)(\d{1,2}[\/\.-]\d{1,2}[\/\.-]\d{2,4})/gi;
    result = result.replace(birthPattern, (full, prefix, dateVal) => {
      recordFinding('contact', 'Data de Nascimento', dateVal);
      return `${prefix}${getMask('DATA_NASCIMENTO')}`;
    });

    // 5.2 E-mail em Markdown: [carlos@example.com](mailto:carlos@example.com) ➔ [EMAIL_OMITIDO] limpo
    const mdEmailPattern = /\[([^\]]*)\]\(mailto:[^)]+\)/gi;
    result = result.replace(mdEmailPattern, (full, emailLabel) => {
      recordFinding('contact', 'E-mail (Link)', full);
      return getMask('EMAIL');
    });

    // 5.3 E-mail em Texto Plano
    const emailPattern = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
    result = result.replace(emailPattern, (match) => {
      recordFinding('contact', 'E-mail', match);
      return getMask('EMAIL');
    });

    // 5.4 Telefone / WhatsApp: (24) 99999-1234, +55 24 99999-1234, etc.
    const phonePattern = /(?:\+?55\s?)?(?:\(?0?[1-9]{2}\)?\s?)?(?:9\s?\d{4}[-.\s]?\d{4}|\d{4}[-.\s]?\d{4})\b/g;
    result = result.replace(phonePattern, (match) => {
      recordFinding('contact', 'Telefone', match);
      return getMask('TELEFONE');
    });
  }

  const totalRedacted = Object.values(stats).reduce((acc, cur) => acc + cur, 0);

  return {
    sanitizedText: result,
    stats,
    totalRedacted,
    findings
  };
}

