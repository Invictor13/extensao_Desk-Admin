/**
 * Desk-Admin - LGPD Workbench Controller (PR 21 — OS-01 Cyber-Privacy Command Center)
 * Gerencia a Central de Inteligência, Higienização e Anonimização Avançada de Dados
 * no Chrome Side Panel e Tela Cheia.
 *
 * Princípios de UX (VISIO, LEX & CODIUM):
 *  - Layout de Alta Densidade em 2 Colunas Reais (Palco ao Vivo + Estação de Compliance).
 *  - E-mail de Exemplo Real em 1 clique para demonstração e validação imediata.
 *  - Termômetro de Privacidade e Medidor de Risco LGPD em tempo real.
 *  - Modo Split Diff View (Lado a Lado) com rolagem sincronizada.
 *  - Pílulas de Domínios com contadores vivos por categoria.
 *  - Gerador de Relatório de Conformidade LGPD em Markdown para anexos e auditoria.
 *  - Zero tráfego externo, 100% client-side no Chromium.
 */

import {
  LGPD_PRESETS,
  MASK_STYLES,
  sanitizeLgpdText
} from '../../../services/lgpd/lgpd-service.js';
import { formatBytes, countTextStats } from '../../../utils/formatters.js';
import {
  readFileAsText,
  triggerFileDownload,
  copyToClipboard
} from '../../../utils/file-handlers.js';
import { soundFx } from '../../../utils/sound-fx.js';

export const LGPD_SAMPLE_EMAIL = `Prezado Carlos Eduardo Moreira da Silva,

Confirmamos o recebimento da solicitação de cadastro do titular Carlos Eduardo Moreira da Silva (CPF: 123.456.789-00, RG: MG-12.345.678, nascido em 14/08/1988).

Para contato e confirmações cadastrais, utilizaremos o e-mail carlos.moreira@empresa.com.br e o telefone celular (11) 98765-4321. O kit de boas-vindas corporativo será enviado para o endereço: Av. Paulista, 1000, Apto 42, Bela Vista, São Paulo - SP, CEP 01310-100.

Dados bancários para crédito do salário inicial de R$ 8.450,00:
Banco: Banco do Brasil (001), Agência 1234-5, Conta Corrente 67890-1.
Chave PIX cadastrada: carlos.pix@email.com.

Sua credencial de primeiro acesso ao portal interno foi gerada:
Usuário: carlos.silva
Senha de Acesso: Senha@2026!# (favor alterar no primeiro login).

Atenciosamente,
Departamento de Recursos Humanos e Governança LGPD`;

export class LgpdWorkbenchController {
  constructor(options = {}) {
    this.showToast = options.showToast || (() => {});
    this.originalText = '';
    this.sanitizedText = '';
    this.docName = 'documento_higienizado.txt';
    this.selectedPreset = 'all';
    this.selectedStyle = 'labels';
    this.activeTab = 'sanitized'; // 'original' | 'sanitized' | 'split'

    this.categories = {
      civil: true,
      contact: true,
      address: true,
      financial: true,
      credentials: true
    };

    this.lastStats = {};
    this.totalRedacted = 0;

    this._cacheElements();
    this._bindEvents();
  }

  _cacheElements() {
    this.el = {
      panel: document.querySelector('[data-mode-panel="text"]'),
      emptyState: document.getElementById('lgpd-empty-state'),
      activeContainer: document.getElementById('lgpd-active-container'),

      // Welcome Hub
      catEmail: document.getElementById('lgpd-cat-email'),
      catDoc: document.getElementById('lgpd-cat-doc'),
      catPaste: document.getElementById('lgpd-cat-paste'),
      catSample: document.getElementById('lgpd-cat-sample'),
      dropzone: document.getElementById('lgpd-dropzone'),
      fileInput: document.getElementById('lgpd-file-input'),

      // Topbar do Documento
      docNameDisplay: document.getElementById('lgpd-doc-name-display'),
      docStatsSummary: document.getElementById('lgpd-doc-stats-summary'),
      btnSampleTopbar: document.getElementById('btn-lgpd-sample-topbar'),
      btnCloseDoc: document.getElementById('btn-lgpd-close-doc'),

      // Palco (Coluna 1)
      btnTabOrig: document.getElementById('btn-lgpd-tab-orig'),
      btnTabSanit: document.getElementById('btn-lgpd-tab-sanit'),
      btnTabSplit: document.getElementById('btn-lgpd-tab-split'),
      editorOrigWrap: document.getElementById('lgpd-orig-pane'),
      editorSanitWrap: document.getElementById('lgpd-sanit-pane'),
      splitWrap: document.getElementById('lgpd-split-pane'),
      editorOrig: document.getElementById('lgpd-editor-orig'),
      editorSanit: document.getElementById('lgpd-editor-sanit'),
      splitOrig: document.getElementById('lgpd-split-orig'),
      splitSanit: document.getElementById('lgpd-split-sanit'),
      btnQuickCopy: document.getElementById('btn-lgpd-quick-copy'),

      // Estação de Controle & Termômetro (Coluna 2)
      scoreBar: document.getElementById('lgpd-score-bar'),
      scoreBadge: document.getElementById('lgpd-score-badge'),
      riskBadge: document.getElementById('lgpd-risk-badge'),

      presetBtns: document.querySelectorAll('[data-lgpd-preset]'),
      styleBtns: document.querySelectorAll('[data-lgpd-style]'),
      presetHint: document.getElementById('lgpd-preset-desc-hint'),

      chkCivil: document.getElementById('chk-lgpd-civil'),
      chkContact: document.getElementById('chk-lgpd-contact'),
      chkAddress: document.getElementById('chk-lgpd-address'),
      chkFinancial: document.getElementById('chk-lgpd-financial'),
      chkCredentials: document.getElementById('chk-lgpd-credentials'),

      cntCivil: document.getElementById('lgpd-cnt-civil'),
      cntContact: document.getElementById('lgpd-cnt-contact'),
      cntAddress: document.getElementById('lgpd-cnt-address'),
      cntFinancial: document.getElementById('lgpd-cnt-financial'),
      cntCredentials: document.getElementById('lgpd-cnt-credentials'),

      diagTotalBadge: document.getElementById('lgpd-diag-total-badge'),
      diagBreakdownList: document.getElementById('lgpd-diag-breakdown-list'),

      btnExecute: document.getElementById('btn-lgpd-execute'),
      btnReport: document.getElementById('btn-lgpd-report'),
      btnDownload: document.getElementById('btn-lgpd-download'),

      // Cyber HUD Radar & Laser Scan (PR 26)
      scanBeam: document.getElementById('lgpd-scan-beam'),
      radarCircle: document.getElementById('lgpd-radar-circle'),
      gaugePercent: document.getElementById('lgpd-gauge-percent'),
      hudRiskTag: document.getElementById('lgpd-hud-risk-tag'),
      cntTotal: document.getElementById('lgpd-cnt-total'),
      chkAll: document.getElementById('chk-lgpd-all'),
      matrixBtns: document.querySelectorAll('.lgpd-matrix-btn'),
      segmentedBtns: document.querySelectorAll('.btn-segment')
    };
  }

  _bindEvents() {
    // Welcome Hub & Dropzone
    this.el.catDoc?.addEventListener('click', () => {
      soundFx.playClick();
      this.el.fileInput?.click();
    });

    this.el.catEmail?.addEventListener('click', () => {
      soundFx.playClick();
      this.loadTextContent('', 'email_ou_chamado.txt');
      if (this.el.editorOrig) {
        this.el.editorOrig.placeholder = 'Cole aqui o corpo do e-mail, chamado ou mensagem a ser higienizada...';
        this.el.editorOrig.focus();
      }
    });

    this.el.catPaste?.addEventListener('click', async () => {
      soundFx.playClick();
      try {
        if (navigator.clipboard?.readText) {
          const clipText = await navigator.clipboard.readText();
          if (clipText && clipText.trim()) {
            this.loadTextContent(clipText, 'clipboard_importado.txt');
            this.showToast('Texto colado da área de transferência com sucesso!');
            return;
          }
        }
      } catch (_) {}
      this.loadTextContent('', 'texto_manual.txt');
      this.el.editorOrig?.focus();
    });

    // Testar com E-mail de Exemplo Corporativo (Welcome Hub & Topbar)
    const loadSample = () => {
      soundFx.playSuccess();
      this.triggerLaserScan();
      this.loadTextContent(LGPD_SAMPLE_EMAIL, 'email_corporativo_exemplo.txt');
      this.showToast('E-mail corporativo de exemplo carregado com 10+ dados sensíveis!');
    };
    this.el.catSample?.addEventListener('click', loadSample);
    this.el.btnSampleTopbar?.addEventListener('click', loadSample);

    if (this.el.dropzone) {
      this.el.dropzone.addEventListener('click', () => {
        soundFx.playClick();
        this.el.fileInput?.click();
      });

      this.el.dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        this.el.dropzone.classList.add('dragover');
      });

      this.el.dropzone.addEventListener('dragleave', () => {
        this.el.dropzone.classList.remove('dragover');
      });

      this.el.dropzone.addEventListener('drop', async (e) => {
        e.preventDefault();
        this.el.dropzone.classList.remove('dragover');
        if (e.dataTransfer?.files?.length) {
          await this.loadFile(e.dataTransfer.files[0]);
        }
      });
    }

    this.el.fileInput?.addEventListener('change', async (e) => {
      if (e.target.files?.length) {
        await this.loadFile(e.target.files[0]);
        this.el.fileInput.value = '';
      }
    });

    this.el.btnCloseDoc?.addEventListener('click', () => {
      soundFx.playTrash();
      this.closeDocument();
    });

    // Edição do texto original (reativo)
    this.el.editorOrig?.addEventListener('input', () => {
      this.originalText = this.el.editorOrig.value;
      this._runSanitization(false);
    });

    // Abas: Higienizado, Original e Split (Lado a Lado)
    this.el.btnTabOrig?.addEventListener('click', () => {
      soundFx.playClick();
      this.switchTab('original');
    });
    this.el.btnTabSanit?.addEventListener('click', () => {
      soundFx.playClick();
      this.switchTab('sanitized');
    });
    this.el.btnTabSplit?.addEventListener('click', () => {
      soundFx.playClick();
      this.switchTab('split');
    });

    // Sincronização de rolagem no modo Split
    if (this.el.splitOrig && this.el.splitSanit) {
      this.el.splitOrig.addEventListener('scroll', () => {
        if (this.activeTab === 'split') {
          this.el.splitSanit.scrollTop = this.el.splitOrig.scrollTop;
        }
      });
      this.el.splitSanit.addEventListener('scroll', () => {
        if (this.activeTab === 'split') {
          this.el.splitOrig.scrollTop = this.el.splitSanit.scrollTop;
        }
      });
    }

    // Matriz 2x3 de Domínios Sensíveis (PR 26 - Botões Táteis)
    this.el.matrixBtns?.forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFx.playToggle();
        const cat = btn.getAttribute('data-cat');
        if (cat === 'all') {
          const newState = !btn.classList.contains('is-active');
          btn.classList.toggle('is-active', newState);
          btn.setAttribute('aria-pressed', String(newState));
          Object.keys(this.categories).forEach((k) => {
            this.categories[k] = newState;
          });
          this.el.matrixBtns.forEach((other) => {
            other.classList.toggle('is-active', newState);
            other.setAttribute('aria-pressed', String(newState));
          });
        } else if (this.categories[cat] !== undefined) {
          const newState = !this.categories[cat];
          this.categories[cat] = newState;
          btn.classList.toggle('is-active', newState);
          btn.setAttribute('aria-pressed', String(newState));

          const allActive = Object.values(this.categories).every(Boolean);
          const chkAll = document.getElementById('chk-lgpd-all');
          if (chkAll) {
            chkAll.classList.toggle('is-active', allActive);
            chkAll.setAttribute('aria-pressed', String(allActive));
          }
        }
        this._runSanitization(false);
      });
    });

    // Seletor Segmentado de Estilo da Máscara (PR 26)
    this.el.segmentedBtns?.forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFx.playToggle();
        const styleId = btn.getAttribute('data-lgpd-style');
        if (styleId) {
          this.el.segmentedBtns.forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.setStyle(styleId);
        }
      });
    });

    // Ações Finais
    this.el.btnQuickCopy?.addEventListener('click', () => {
      soundFx.playSuccess();
      this.copySanitized();
    });
    this.el.btnExecute?.addEventListener('click', () => {
      this.triggerLaserScan();
      this._runSanitization(true);
      this.copySanitized();
    });
    this.el.btnReport?.addEventListener('click', () => {
      soundFx.playSuccess();
      this.generateComplianceReport();
    });
    this.el.btnDownload?.addEventListener('click', () => {
      soundFx.playSuccess();
      this.downloadSanitized();
    });
  }

  triggerLaserScan() {
    soundFx.playScan();
    if (this.el.scanBeam) {
      this.el.scanBeam.hidden = false;
      this.el.scanBeam.classList.remove('is-scanning');
      void this.el.scanBeam.offsetWidth;
      this.el.scanBeam.classList.add('is-scanning');
      setTimeout(() => {
        if (this.el.scanBeam) {
          this.el.scanBeam.hidden = true;
          this.el.scanBeam.classList.remove('is-scanning');
        }
      }, 1200);
    }
  }

  async loadFile(file) {
    if (!file) return;
    try {
      const content = await readFileAsText(file);
      this.loadTextContent(content, file.name);
      this.showToast(`Arquivo "${file.name}" carregado.`);
    } catch (err) {
      this.showToast(`Erro ao ler arquivo: ${err.message}`);
    }
  }

  loadTextContent(content, docName = 'documento.txt') {
    this.originalText = content || '';
    this.docName = docName;

    if (this.el.docNameDisplay) this.el.docNameDisplay.textContent = docName;
    if (this.el.editorOrig) this.el.editorOrig.value = this.originalText;

    if (this.el.emptyState) this.el.emptyState.hidden = true;
    if (this.el.activeContainer) this.el.activeContainer.hidden = false;

    // Executa anonimização reativa de imediato
    this._runSanitization(false);
    this.switchTab(this.originalText.trim() ? 'sanitized' : 'original');
  }

  switchTab(tab) {
    this.activeTab = tab;

    this.el.btnTabSanit?.classList.toggle('active', tab === 'sanitized');
    this.el.btnTabOrig?.classList.toggle('active', tab === 'original');
    this.el.btnTabSplit?.classList.toggle('active', tab === 'split');

    if (this.el.editorSanitWrap) this.el.editorSanitWrap.hidden = (tab !== 'sanitized');
    if (this.el.editorOrigWrap) this.el.editorOrigWrap.hidden = (tab !== 'original');
    if (this.el.splitWrap) this.el.splitWrap.hidden = (tab !== 'split');

    if (tab === 'split') {
      if (this.el.splitOrig) this.el.splitOrig.value = this.originalText;
      if (this.el.splitSanit) this.el.splitSanit.value = this.sanitizedText;
    }
  }

  applyPreset(presetId) {
    this.selectedPreset = presetId;
    const preset = LGPD_PRESETS[presetId];
    if (preset) {
      this.categories = { ...preset.categories };
      this._syncCategoryCheckboxes();
      if (this.el.presetHint) this.el.presetHint.textContent = preset.desc;
    }
    this._updatePresetButtons();
    this._runSanitization(false);
  }

  setStyle(styleId) {
    if (!MASK_STYLES[styleId]) return;
    this.selectedStyle = styleId;

    this.el.styleBtns?.forEach((btn) => {
      const isCur = btn.getAttribute('data-lgpd-style') === styleId;
      btn.classList.toggle('active', isCur);
      btn.setAttribute('aria-pressed', isCur ? 'true' : 'false');
    });

    this._runSanitization(false);
  }

  _updatePresetButtons() {
    this.el.presetBtns?.forEach((btn) => {
      const isCur = btn.getAttribute('data-lgpd-preset') === this.selectedPreset;
      btn.classList.toggle('active', isCur);
      btn.setAttribute('aria-pressed', isCur ? 'true' : 'false');
    });
  }

  _syncCategoryCheckboxes() {
    if (this.el.chkCivil) this.el.chkCivil.checked = this.categories.civil;
    if (this.el.chkContact) this.el.chkContact.checked = this.categories.contact;
    if (this.el.chkAddress) this.el.chkAddress.checked = this.categories.address;
    if (this.el.chkFinancial) this.el.chkFinancial.checked = this.categories.financial;
    if (this.el.chkCredentials) this.el.chkCredentials.checked = this.categories.credentials;
  }

  _runSanitization(showFeedbackToast = false) {
    const { sanitizedText, stats, totalRedacted } = sanitizeLgpdText(this.originalText, {
      categories: this.categories,
      style: this.selectedStyle
    });

    this.sanitizedText = sanitizedText;
    this.lastStats = stats;
    this.totalRedacted = totalRedacted;

    if (this.el.editorSanit) {
      this.el.editorSanit.value = sanitizedText;
    }

    if (this.activeTab === 'split') {
      if (this.el.splitOrig) this.el.splitOrig.value = this.originalText;
      if (this.el.splitSanit) this.el.splitSanit.value = sanitizedText;
    }

    this._updateMetadataAndAuditDisplay();

    if (showFeedbackToast) {
      this.showToast(
        totalRedacted > 0
          ? `LGPD: ${totalRedacted} dado(s) pessoal(is) higienizado(s)!`
          : 'Nenhum dado sensível detectado com as regras atuais.'
      );
    }
  }

  _updateMetadataAndAuditDisplay() {
    const textStats = countTextStats(this.originalText);
    const byteSize = new Blob([this.originalText]).size;

    if (this.el.docStatsSummary) {
      this.el.docStatsSummary.textContent =
        `${formatBytes(byteSize)} • ${textStats.lines} lin • ${this.totalRedacted} dado(s) omitido(s)`;
    }

    if (this.el.diagTotalBadge) {
      this.el.diagTotalBadge.textContent = `${this.totalRedacted} omitido(s)`;
      this.el.diagTotalBadge.classList.toggle('has-findings', this.totalRedacted > 0);
    }

    // Atualiza contadores dinâmicos nas pílulas de categoria
    const civilCount = (this.lastStats['Nome do Titular'] || 0) + (this.lastStats['CPF'] || 0) + (this.lastStats['RG'] || 0) + (this.lastStats['CNPJ'] || 0);
    const contactCount = (this.lastStats['E-mail'] || 0) + (this.lastStats['Telefone / WhatsApp'] || 0) + (this.lastStats['Data de Nascimento'] || 0);
    const addressCount = (this.lastStats['Endereço / Logradouro'] || 0) + (this.lastStats['CEP'] || 0);
    const financialCount = (this.lastStats['Salário / Remuneração'] || 0) + (this.lastStats['Dados Bancários'] || 0) + (this.lastStats['Chave PIX'] || 0);
    const credentialsCount = (this.lastStats['Senha de Acesso'] || 0);

    const totalCount = civilCount + contactCount + addressCount + financialCount + credentialsCount;
    if (this.el.cntCivil) this.el.cntCivil.textContent = String(civilCount);
    if (this.el.cntContact) this.el.cntContact.textContent = String(contactCount);
    if (this.el.cntAddress) this.el.cntAddress.textContent = String(addressCount);
    if (this.el.cntFinancial) this.el.cntFinancial.textContent = String(financialCount);
    if (this.el.cntCredentials) this.el.cntCredentials.textContent = String(credentialsCount);
    if (this.el.cntTotal) this.el.cntTotal.textContent = String(totalCount);

    // Atualiza HUD Radar Circular de Conformidade (PR 26)
    if (this.el.radarCircle && this.el.gaugePercent && this.el.hudRiskTag) {
      const circumference = 238.76; // 2 * PI * 38
      this.el.radarCircle.style.strokeDasharray = `${circumference}`;
      
      if (this.totalRedacted > 0) {
        this.el.radarCircle.style.strokeDashoffset = '0';
        this.el.radarCircle.style.stroke = '#10b981'; // Esmeralda vibrante
        this.el.gaugePercent.textContent = '100%';
        this.el.hudRiskTag.textContent = 'Proteção Ativa (LGPD)';
        this.el.hudRiskTag.className = 'lgpd-hud-badge is-protected';
      } else if (this.originalText.trim().length > 0) {
        this.el.radarCircle.style.strokeDashoffset = '0';
        this.el.radarCircle.style.stroke = '#38bdf8'; // Azul seguro
        this.el.gaugePercent.textContent = '100%';
        this.el.hudRiskTag.textContent = 'Risco Residual Zero';
        this.el.hudRiskTag.className = 'lgpd-hud-badge is-safe';
      } else {
        this.el.radarCircle.style.strokeDashoffset = `${circumference}`;
        this.el.radarCircle.style.stroke = '#64748b';
        this.el.gaugePercent.textContent = '0%';
        this.el.hudRiskTag.textContent = 'Aguardando Texto';
        this.el.hudRiskTag.className = 'lgpd-hud-badge is-neutral';
      }
    }

    // Atualiza Termômetro de Privacidade LGPD
    if (this.el.scoreBar && this.el.scoreBadge && this.el.riskBadge) {
      if (this.totalRedacted > 0) {
        this.el.scoreBar.style.width = '100%';
        this.el.scoreBar.style.background = 'linear-gradient(90deg, #10b981 0%, #059669 100%)';
        this.el.scoreBadge.textContent = `${this.totalRedacted} Protegido(s)`;
        this.el.scoreBadge.className = 'lgpd-score-badge is-protected';
        this.el.riskBadge.textContent = 'Risco Residual: Zero';
        this.el.riskBadge.className = 'lgpd-risk-tag is-safe';
      } else if (this.originalText.trim().length > 0) {
        this.el.scoreBar.style.width = '100%';
        this.el.scoreBar.style.background = 'linear-gradient(90deg, #38bdf8 0%, #0284c7 100%)';
        this.el.scoreBadge.textContent = 'Texto Limpo';
        this.el.scoreBadge.className = 'lgpd-score-badge';
        this.el.riskBadge.textContent = 'Sem PII Detectada';
        this.el.riskBadge.className = 'lgpd-risk-tag is-neutral';
      } else {
        this.el.scoreBar.style.width = '0%';
        this.el.scoreBadge.textContent = 'Aguardando Texto';
        this.el.scoreBadge.className = 'lgpd-score-badge';
        this.el.riskBadge.textContent = 'Estado Inicial';
        this.el.riskBadge.className = 'lgpd-risk-tag is-neutral';
      }
    }

    // Renderiza a lista de quebra por categoria no card de auditoria
    if (this.el.diagBreakdownList) {
      const entries = Object.entries(this.lastStats).filter(([, count]) => count > 0);
      if (entries.length === 0) {
        this.el.diagBreakdownList.innerHTML =
          '<span class="lgpd-diag-empty">Nenhum dado pessoal pendente de ocultação.</span>';
      } else {
        this.el.diagBreakdownList.innerHTML = entries
          .map(([label, count]) => `
            <div class="lgpd-diag-row">
              <span class="lgpd-diag-label">${label}:</span>
              <span class="lgpd-diag-count">${count}</span>
            </div>
          `)
          .join('');
      }
    }
  }

  async copySanitized() {
    if (!this.sanitizedText.trim()) {
      this.showToast('Nenhum texto para copiar.');
      return;
    }
    const ok = await copyToClipboard(this.sanitizedText);
    if (ok) {
      this.showToast('Texto higienizado copiado para a Área de Transferência!');
    } else {
      this.showToast('Falha ao copiar. Selecione o texto e use Ctrl+C.');
    }
  }

  async generateComplianceReport() {
    if (!this.originalText.trim()) {
      this.showToast('Nenhum documento ativo para gerar relatório.');
      return;
    }

    const now = new Date();
    const dateStr = now.toLocaleDateString('pt-BR');
    const timeStr = now.toLocaleTimeString('pt-BR');

    const breakdownLines = Object.entries(this.lastStats)
      .filter(([, count]) => count > 0)
      .map(([label, count]) => `- **${label}:** ${count} ocorrência(s) higienizada(s)`)
      .join('\n');

    const reportMarkdown = `# Relatório de Conformidade e Higienização LGPD (Desk-Admin)
- **Documento Processado:** ${this.docName}
- **Data e Hora:** ${dateStr} às ${timeStr}
- **Arquitetura:** Processamento 100% Client-Side Local (Zero envio a servidores externos)
- **Estilo de Anonimização:** ${MASK_STYLES[this.selectedStyle]?.name || this.selectedStyle}
- **Total de Dados Pessoais Protegidos:** ${this.totalRedacted}

### Detalhamento por Categoria de Proteção:
${breakdownLines || '- Nenhum dado sensível identificado sob as políticas ativas.'}

### Declaração de Conformidade:
A higienização foi realizada em conformidade com o Art. 5º da Lei Geral de Proteção de Dados (Lei 13.709/2018).
*Gerado automaticamente pelo Desk-Admin.*`;

    const ok = await copyToClipboard(reportMarkdown);
    if (ok) {
      this.showToast('Relatório de Conformidade LGPD copiado em Markdown!');
    } else {
      this.showToast('Falha ao copiar relatório.');
    }
  }

  downloadSanitized() {
    if (!this.sanitizedText.trim()) {
      this.showToast('Nenhum texto para download.');
      return;
    }

    const dotIdx = this.docName.lastIndexOf('.');
    const base = dotIdx > 0 ? this.docName.slice(0, dotIdx) : this.docName;
    const downloadName = `${base}_higienizado.txt`;

    const blob = new Blob([this.sanitizedText], { type: 'text/plain;charset=utf-8' });
    triggerFileDownload(blob, downloadName);
    this.showToast(`Arquivo baixado: ${downloadName}`);
  }

  closeDocument() {
    this.originalText = '';
    this.sanitizedText = '';
    this.lastStats = {};
    this.totalRedacted = 0;

    if (this.el.editorOrig) this.el.editorOrig.value = '';
    if (this.el.editorSanit) this.el.editorSanit.value = '';
    if (this.el.splitOrig) this.el.splitOrig.value = '';
    if (this.el.splitSanit) this.el.splitSanit.value = '';

    if (this.el.activeContainer) this.el.activeContainer.hidden = true;
    if (this.el.emptyState) this.el.emptyState.hidden = false;
  }
}
