/**
 * Desk-Admin - Client-Side i18n Dictionary (PT-BR, EN, ES)
 * Default language: pt-BR. Persisted locally in localStorage ('deskadmin-lang').
 */

const STORAGE_KEY = 'deskadmin-lang';
const SUPPORTED_LANGS = ['pt-BR', 'en', 'es'];

const TRANSLATIONS = {
  'pt-BR': {
    back: 'Voltar',
    name_label: 'Nome:',
    size_label: 'Tamanho:',
    file_label: 'Arquivo:',
    restore: 'Restaurar',
    close: 'Fechar',
    attach: 'Anexar',
    change_file: '✕ Trocar',
    clear: 'Limpar',

    desk_eyebrow: 'Ferramentas para documentos e mídia',
    card_pdf_title: 'PDF',
    card_pdf_desc: 'Visualize e organize páginas, compacte e exporte PDFs',
    card_comp_title: 'Compactar mídia',
    card_comp_desc: 'Reduza imagens, vídeos e áudios',
    card_conv_title: 'Converter arquivos',
    card_conv_desc: 'Converta entre formatos compatíveis',

    pdf_welcome_title: 'Seu PDF, do seu jeito',
    pdf_welcome_sub: 'Organize, compacte e exporte. Tudo no seu dispositivo.',
    pdf_feat_1_t: 'Organize páginas',
    pdf_feat_1_d: 'Reordene ou remova páginas do arquivo.',
    pdf_feat_2_t: 'Gire páginas',
    pdf_feat_2_d: 'Ajuste a orientação de uma ou várias.',
    pdf_feat_3_t: 'Extraia páginas',
    pdf_feat_3_d: 'Crie um novo PDF só com sua seleção.',
    pdf_feat_4_t: 'Comprima e exporte',
    pdf_feat_4_d: 'Escolha a qualidade e salve o resultado.',
    pdf_drop_prefix: 'Solte um PDF aqui ou',
    pdf_drop_btn: 'escolha um arquivo',
    pdf_compress_toggle: 'Compactar PDF',
    pdf_mode_lossless_t: 'Sem perda',
    pdf_mode_lossless_s: 'Qualidade intacta',
    pdf_mode_balanced_t: 'Fotos equilibradas',
    pdf_mode_balanced_s: 'Recomendado',
    pdf_mode_max_t: 'Fotos menores',
    pdf_mode_max_s: 'Menor arquivo',
    pdf_export_btn: 'Exportar PDF',
    pdf_ready_title: 'PDF Pronto!',
    pdf_orig: 'Original',
    pdf_new_size: 'Novo Tamanho',
    pdf_download_btn: 'Baixar PDF',
    pdf_try_another: 'Testar outra medida agora:',

    comp_welcome_title: 'Compactar mídia',
    comp_welcome_sub: 'Escolha uma categoria ou importe um arquivo.',
    comp_cat_img_t: 'Fotos e Imagens',
    comp_cat_img_d: 'JPG, PNG, WebP, AVIF',
    comp_cat_vid_t: 'Vídeos',
    comp_cat_vid_d: 'MP4, WebM, MOV',
    comp_cat_aud_t: 'Áudios',
    comp_cat_aud_d: 'WAV, MP3, OGG',
    comp_drop_text: 'Solte sua mídia ou clique para escolher.',
    comp_preset_light_t: 'Leve',
    comp_preset_light_s: 'Preserva mais qualidade',
    comp_preset_mod_t: 'Moderada',
    comp_preset_mod_s: 'Redução equilibrada',
    comp_preset_high_t: 'Alta',
    comp_preset_high_s: 'Reduz mais o arquivo',
    comp_preset_max_t: 'Máxima',
    comp_preset_max_s: 'Menor arquivo possível',
    comp_snapshot: '📸 Snapshot HD',
    comp_extract_audio: '🎵 Extrair Áudio',
    comp_execute: 'Compactar e baixar',

    conv_welcome_title: 'Converter arquivos',
    conv_welcome_sub: 'Escolha o tipo de arquivo e importe.',
    conv_cat_vid_t: 'Vídeos',
    conv_cat_vid_d: 'Áudio, imagem e WebM',
    conv_cat_aud_t: 'Áudios',
    conv_cat_aud_d: 'Mensagens e gravações',
    conv_cat_img_t: 'Imagens',
    conv_cat_img_d: 'JPG, PNG, WebP e PDF',
    conv_cat_data_t: 'Planilhas',
    conv_cat_data_d: 'ODS, ODT, XLSX, CSV e JSON',
    conv_drop_text: 'Solte seus arquivos ou clique para escolher.',
    conv_output_title: 'Formato de saída',
    conv_table_title: 'Visualização Tabular da Planilha:',
    conv_copy_excel: '📋 Copiar p/ Excel / Sheets',
    conv_execute: 'Converter e baixar',

    footer_by: 'Desenvolvido por',
    footer_source: 'Código-fonte',
    footer_about: 'Sobre',
    about_title: 'Sobre o Desenvolvedor'
  },

  en: {
    back: 'Back',
    name_label: 'Name:',
    size_label: 'Size:',
    file_label: 'File:',
    restore: 'Restore',
    close: 'Close',
    attach: 'Attach',
    change_file: '✕ Change',
    clear: 'Clear',

    desk_eyebrow: 'Tools for documents and media',
    card_pdf_title: 'PDF',
    card_pdf_desc: 'View and organize pages, compress and export PDFs',
    card_comp_title: 'Compress media',
    card_comp_desc: 'Reduce images, videos and audio files',
    card_conv_title: 'Convert files',
    card_conv_desc: 'Convert between compatible formats',

    pdf_welcome_title: 'Your PDF, your way',
    pdf_welcome_sub: 'Organize, compress and export. All on your device.',
    pdf_feat_1_t: 'Organize pages',
    pdf_feat_1_d: 'Reorder or remove document pages.',
    pdf_feat_2_t: 'Rotate pages',
    pdf_feat_2_d: 'Adjust orientation for one or more pages.',
    pdf_feat_3_t: 'Extract pages',
    pdf_feat_3_d: 'Create a new PDF with your selection.',
    pdf_feat_4_t: 'Compress & export',
    pdf_feat_4_d: 'Choose quality and save the result.',
    pdf_drop_prefix: 'Drop a PDF here or',
    pdf_drop_btn: 'choose a file',
    pdf_compress_toggle: 'Compress PDF',
    pdf_mode_lossless_t: 'Lossless',
    pdf_mode_lossless_s: 'Original quality',
    pdf_mode_balanced_t: 'Balanced photos',
    pdf_mode_balanced_s: 'Recommended',
    pdf_mode_max_t: 'Smaller photos',
    pdf_mode_max_s: 'Smallest file',
    pdf_export_btn: 'Export PDF',
    pdf_ready_title: 'PDF Ready!',
    pdf_orig: 'Original',
    pdf_new_size: 'New Size',
    pdf_download_btn: 'Download PDF',
    pdf_try_another: 'Try another level now:',

    comp_welcome_title: 'Compress media',
    comp_welcome_sub: 'Choose a category or import a file.',
    comp_cat_img_t: 'Photos & Images',
    comp_cat_img_d: 'JPG, PNG, WebP, AVIF',
    comp_cat_vid_t: 'Videos',
    comp_cat_vid_d: 'MP4, WebM, MOV',
    comp_cat_aud_t: 'Audio',
    comp_cat_aud_d: 'WAV, MP3, OGG',
    comp_drop_text: 'Drop your media or click to choose.',
    comp_preset_light_t: 'Light',
    comp_preset_light_s: 'Preserves more quality',
    comp_preset_mod_t: 'Moderate',
    comp_preset_mod_s: 'Balanced reduction',
    comp_preset_high_t: 'High',
    comp_preset_high_s: 'Reduces file size further',
    comp_preset_max_t: 'Maximum',
    comp_preset_max_s: 'Smallest possible file',
    comp_snapshot: '📸 Snapshot HD',
    comp_extract_audio: '🎵 Extract Audio',
    comp_execute: 'Compress & download',

    conv_welcome_title: 'Convert files',
    conv_welcome_sub: 'Choose a file type and import.',
    conv_cat_vid_t: 'Videos',
    conv_cat_vid_d: 'Audio, image and WebM',
    conv_cat_aud_t: 'Audio',
    conv_cat_aud_d: 'Messages and recordings',
    conv_cat_img_t: 'Images',
    conv_cat_img_d: 'JPG, PNG, WebP and PDF',
    conv_cat_data_t: 'Spreadsheets',
    conv_cat_data_d: 'ODS, ODT, XLSX, CSV and JSON',
    conv_drop_text: 'Drop your files or click to choose.',
    conv_output_title: 'Output format',
    conv_table_title: 'Spreadsheet Table Preview:',
    conv_copy_excel: '📋 Copy to Excel / Sheets',
    conv_execute: 'Convert & download',

    footer_by: 'Developed by',
    footer_source: 'Source code',
    footer_about: 'About',
    about_title: 'About the Developer'
  },

  es: {
    back: 'Volver',
    name_label: 'Nombre:',
    size_label: 'Tamaño:',
    file_label: 'Archivo:',
    restore: 'Restaurar',
    close: 'Cerrar',
    attach: 'Adjuntar',
    change_file: '✕ Cambiar',
    clear: 'Limpiar',

    desk_eyebrow: 'Herramientas para documentos y multimedia',
    card_pdf_title: 'PDF',
    card_pdf_desc: 'Visualiza y organiza páginas, comprime y exporta PDFs',
    card_comp_title: 'Comprimir media',
    card_comp_desc: 'Reduce imágenes, videos y audios',
    card_conv_title: 'Convertir archivos',
    card_conv_desc: 'Convierte entre formatos compatibles',

    pdf_welcome_title: 'Tu PDF, a tu manera',
    pdf_welcome_sub: 'Organiza, comprime y exporta. Todo en tu dispositivo.',
    pdf_feat_1_t: 'Organiza páginas',
    pdf_feat_1_d: 'Reordena o elimina páginas del archivo.',
    pdf_feat_2_t: 'Gira páginas',
    pdf_feat_2_d: 'Ajusta la orientación de una o varias.',
    pdf_feat_3_t: 'Extrae páginas',
    pdf_feat_3_d: 'Crea un nuevo PDF solo con tu selección.',
    pdf_feat_4_t: 'Comprime y exporta',
    pdf_feat_4_d: 'Elige la calidad y guarda el resultado.',
    pdf_drop_prefix: 'Suelta un PDF aquí o',
    pdf_drop_btn: 'elige un archivo',
    pdf_compress_toggle: 'Comprimir PDF',
    pdf_mode_lossless_t: 'Sin pérdida',
    pdf_mode_lossless_s: 'Calidad intacta',
    pdf_mode_balanced_t: 'Fotos equilibradas',
    pdf_mode_balanced_s: 'Recomendado',
    pdf_mode_max_t: 'Fotos menores',
    pdf_mode_max_s: 'Archivo más pequeño',
    pdf_export_btn: 'Exportar PDF',
    pdf_ready_title: '¡PDF Listo!',
    pdf_orig: 'Original',
    pdf_new_size: 'Nuevo Tamaño',
    pdf_download_btn: 'Descargar PDF',
    pdf_try_another: 'Probar otra medida ahora:',

    comp_welcome_title: 'Comprimir media',
    comp_welcome_sub: 'Elige una categoría o importa un archivo.',
    comp_cat_img_t: 'Fotos e Imágenes',
    comp_cat_img_d: 'JPG, PNG, WebP, AVIF',
    comp_cat_vid_t: 'Videos',
    comp_cat_vid_d: 'MP4, WebM, MOV',
    comp_cat_aud_t: 'Audios',
    comp_cat_aud_d: 'WAV, MP3, OGG',
    comp_drop_text: 'Suelta tu archivo o haz clic para elegir.',
    comp_preset_light_t: 'Ligera',
    comp_preset_light_s: 'Preserva más calidad',
    comp_preset_mod_t: 'Moderada',
    comp_preset_mod_s: 'Reducción equilibrada',
    comp_preset_high_t: 'Alta',
    comp_preset_high_s: 'Reduce más el archivo',
    comp_preset_max_t: 'Máxima',
    comp_preset_max_s: 'Archivo más pequeño',
    comp_snapshot: '📸 Captura HD',
    comp_extract_audio: '🎵 Extraer Audio',
    comp_execute: 'Comprimir y descargar',

    conv_welcome_title: 'Convertir archivos',
    conv_welcome_sub: 'Elige el tipo de archivo e importa.',
    conv_cat_vid_t: 'Videos',
    conv_cat_vid_d: 'Audio, imagen y WebM',
    conv_cat_aud_t: 'Audios',
    conv_cat_aud_d: 'Mensajes y grabaciones',
    conv_cat_img_t: 'Imágenes',
    conv_cat_img_d: 'JPG, PNG, WebP y PDF',
    conv_cat_data_t: 'Hojas de cálculo',
    conv_cat_data_d: 'ODS, ODT, XLSX, CSV y JSON',
    conv_drop_text: 'Suelta tus archivos o haz clic para elegir.',
    conv_output_title: 'Formato de salida',
    conv_table_title: 'Vista Tabular de la Hoja:',
    conv_copy_excel: '📋 Copiar a Excel / Sheets',
    conv_execute: 'Convertir y descargar',

    footer_by: 'Desarrollado por',
    footer_source: 'Código fuente',
    footer_about: 'Acerca de',
    about_title: 'Sobre el Desarrollador'
  }
};

export function getSavedLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (SUPPORTED_LANGS.includes(saved)) return saved;
  } catch (_) {}
  return 'pt-BR';
}

export function saveLang(lang) {
  if (!SUPPORTED_LANGS.includes(lang)) return;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch (_) {}
}

function setText(selector, text) {
  const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
  if (el && typeof text === 'string') el.textContent = text;
}

export function applyTranslations(lang = 'pt-BR') {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS['pt-BR'];
  document.documentElement.lang = lang;

  // Global Header
  setText('#btn-return-desk-global span:last-child', dict.back);
  setText('#pdf-header-doc-bar .pdf-file-name-row .pdf-file-label', dict.name_label);
  setText('#pdf-header-doc-bar .pdf-file-size-row .pdf-file-label', dict.size_label);
  setText('#btn-pdf-reset', dict.restore);
  setText('#btn-pdf-close', dict.close);
  setText('#btn-pdf-add-more', dict.attach);

  setText('#comp-header-doc-bar .pdf-file-info-row:nth-child(1) .pdf-file-label', dict.name_label);
  setText('#comp-header-doc-bar .pdf-file-info-row:nth-child(2) .pdf-file-label', dict.size_label);
  setText('#btn-comp-close-file', dict.change_file);

  setText('#conv-header-doc-bar .pdf-file-info-row:nth-child(1) .pdf-file-label', dict.file_label);
  setText('#conv-header-doc-bar .pdf-file-info-row:nth-child(2) .pdf-file-label', dict.size_label);
  setText('#btn-conv-clear-all', dict.clear);

  // Desk Home
  setText('.desk-eyebrow', dict.desk_eyebrow);
  setText('[data-desk-card="pdf"] .desk-card-title', dict.card_pdf_title);
  setText('[data-desk-card="pdf"] .desk-card-desc', dict.card_pdf_desc);
  setText('[data-desk-card="compressor"] .desk-card-title', dict.card_comp_title);
  setText('[data-desk-card="compressor"] .desk-card-desc', dict.card_comp_desc);
  setText('[data-desk-card="converter"] .desk-card-title', dict.card_conv_title);
  setText('[data-desk-card="converter"] .desk-card-desc', dict.card_conv_desc);

  // PDF Empty + Dock + Success Modal
  setText('#pdf-empty-state .conv-welcome-title', dict.pdf_welcome_title);
  setText('#pdf-empty-state .conv-welcome-sub', dict.pdf_welcome_sub);
  const featCards = document.querySelectorAll('#pdf-empty-state .pdf-feature-card');
  if (featCards.length >= 4) {
    setText(featCards[0].querySelector('.pdf-feature-title'), dict.pdf_feat_1_t);
    setText(featCards[0].querySelector('.pdf-feature-desc'), dict.pdf_feat_1_d);
    setText(featCards[1].querySelector('.pdf-feature-title'), dict.pdf_feat_2_t);
    setText(featCards[1].querySelector('.pdf-feature-desc'), dict.pdf_feat_2_d);
    setText(featCards[2].querySelector('.pdf-feature-title'), dict.pdf_feat_3_t);
    setText(featCards[2].querySelector('.pdf-feature-desc'), dict.pdf_feat_3_d);
    setText(featCards[3].querySelector('.pdf-feature-title'), dict.pdf_feat_4_t);
    setText(featCards[3].querySelector('.pdf-feature-desc'), dict.pdf_feat_4_d);
  }
  const pdfDropPrimary = document.querySelector('#pdf-dropzone .dropzone-primary');
  if (pdfDropPrimary && pdfDropPrimary.firstChild?.nodeType === Node.TEXT_NODE) {
    pdfDropPrimary.firstChild.textContent = `${dict.pdf_drop_prefix} `;
  }
  setText('#btn-pdf-browse', dict.pdf_drop_btn);
  setText('.pdf-compress-toggle-label', dict.pdf_compress_toggle);
  setText('.pdf-mode-pill[data-pdf-mode="medium"] .pdf-mode-pill-title', dict.pdf_mode_lossless_t);
  setText('.pdf-mode-pill[data-pdf-mode="medium"] .pdf-mode-pill-sub', dict.pdf_mode_lossless_s);
  setText('.pdf-mode-pill[data-pdf-mode="high"] .pdf-mode-pill-title', dict.pdf_mode_balanced_t);
  setText('.pdf-mode-pill[data-pdf-mode="high"] .pdf-mode-pill-sub', dict.pdf_mode_balanced_s);
  setText('.pdf-mode-pill[data-pdf-mode="max"] .pdf-mode-pill-title', dict.pdf_mode_max_t);
  setText('.pdf-mode-pill[data-pdf-mode="max"] .pdf-mode-pill-sub', dict.pdf_mode_max_s);
  setText('#btn-pdf-export span', dict.pdf_export_btn);

  setText('#export-phase-success .modal-title', dict.pdf_ready_title);
  const compCols = document.querySelectorAll('#export-phase-success .export-comparison-box .comp-label');
  if (compCols.length >= 2) {
    setText(compCols[0], dict.pdf_orig);
    setText(compCols[1], dict.pdf_new_size);
  }
  setText('#btn-export-download-file span', dict.pdf_download_btn);
  setText('.export-quick-switch-label', dict.pdf_try_another);
  setText('[data-quick-recompress="medium"] .quick-pill-name', dict.pdf_mode_lossless_t);
  setText('[data-quick-recompress="high"] .quick-pill-name', dict.pdf_mode_balanced_t);
  setText('[data-quick-recompress="max"] .quick-pill-name', dict.pdf_mode_max_t);

  // Media Compressor
  setText('#comp-empty-state .conv-welcome-title', dict.comp_welcome_title);
  setText('#comp-empty-state .conv-welcome-sub', dict.comp_welcome_sub);
  setText('#comp-cat-images .conv-hub-card-title', dict.comp_cat_img_t);
  setText('#comp-cat-images .conv-hub-card-desc', dict.comp_cat_img_d);
  setText('#comp-cat-videos .conv-hub-card-title', dict.comp_cat_vid_t);
  setText('#comp-cat-videos .conv-hub-card-desc', dict.comp_cat_vid_d);
  setText('#comp-cat-audios .conv-hub-card-title', dict.comp_cat_aud_t);
  setText('#comp-cat-audios .conv-hub-card-desc', dict.comp_cat_aud_d);
  setText('#comp-dropzone .dropzone-primary', dict.comp_drop_text);
  setText('[data-comp-preset="balanced"] .comp-preset-name', dict.comp_preset_light_t);
  setText('[data-comp-preset="balanced"] .comp-preset-sub', dict.comp_preset_light_s);
  setText('[data-comp-preset="email"] .comp-preset-name', dict.comp_preset_mod_t);
  setText('[data-comp-preset="email"] .comp-preset-sub', dict.comp_preset_mod_s);
  setText('[data-comp-preset="portal"] .comp-preset-name', dict.comp_preset_high_t);
  setText('[data-comp-preset="portal"] .comp-preset-sub', dict.comp_preset_high_s);
  setText('[data-comp-preset="whatsapp"] .comp-preset-name', dict.comp_preset_max_t);
  setText('[data-comp-preset="whatsapp"] .comp-preset-sub', dict.comp_preset_max_s);
  setText('#btn-comp-snapshot', dict.comp_snapshot);
  setText('#btn-comp-extract-audio', dict.comp_extract_audio);
  setText('#btn-comp-execute', dict.comp_execute);
  setText('#btn-comp-dock-close', dict.close);

  // Converter
  setText('#conv-empty-state .conv-hero-title', dict.conv_welcome_title);
  setText('#conv-empty-state .conv-hero-desc', dict.conv_welcome_sub);
  setText('[data-conv-quick="video"] .conv-hub-card-title', dict.conv_cat_vid_t);
  setText('[data-conv-quick="video"] .conv-hub-card-desc', dict.conv_cat_vid_d);
  setText('[data-conv-quick="audio"] .conv-hub-card-title', dict.conv_cat_aud_t);
  setText('[data-conv-quick="audio"] .conv-hub-card-desc', dict.conv_cat_aud_d);
  setText('[data-conv-quick="images"] .conv-hub-card-title', dict.conv_cat_img_t);
  setText('[data-conv-quick="images"] .conv-hub-card-desc', dict.conv_cat_img_d);
  setText('[data-conv-quick="data"] .conv-hub-card-title', dict.conv_cat_data_t);
  setText('[data-conv-quick="data"] .conv-hub-card-desc', dict.conv_cat_data_d);
  setText('#conv-dropzone .dropzone-primary', dict.conv_drop_text);
  setText('.conv-station-title', dict.conv_output_title);
  setText('.conv-section-title', dict.conv_table_title);
  setText('#btn-conv-copy-excel', dict.conv_copy_excel);
  setText('#btn-conv-execute', dict.conv_execute);
  setText('#btn-conv-dock-close', dict.close);

  // Footer & About
  setText('.footer-prefix', dict.footer_by);
  const links = document.querySelectorAll('.footer-actions-line .footer-link-btn');
  if (links.length >= 3) {
    setText(links[1], dict.footer_source);
    setText(links[2], dict.footer_about);
  }
  setText('#developer-about-modal .modal-title', dict.about_title);
}
