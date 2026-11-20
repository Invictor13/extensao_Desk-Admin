import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sanitizeLgpdText, MASK_STYLES } from '../src/services/lgpd/lgpd-service.js';

const controller = readFileSync(new URL('../src/sidepanel/modules/lgpd-workbench/lgpd-controller.js', import.meta.url), 'utf8');
const sample = controller.match(/LGPD_SAMPLE_EMAIL = `([\s\S]*?)`;/)[1];
const values = ['MG-12.345.678', '14/08/1988', '1234-5', '67890-1', 'carlos.silva', 'carlos.pix@email.com'];
for (const style of Object.keys(MASK_STYLES)) {
  test(`corporate sample masks reported leaks with ${style}`, () => {
    const result = sanitizeLgpdText(sample, { style });
    for (const value of values) assert.ok(!result.sanitizedText.includes(value), `Leaked ${value}`);
    for (const label of ['RG', 'Data de Nascimento', 'Agência', 'Conta Bancária', 'Login', 'Chave PIX']) {
      assert.equal(result.stats[label], 1, label);
    }
    assert.equal(result.totalRedacted, result.findings.length);
  });
}
test('contextual variants preserve surrounding text', () => {
  const result = sanitizeLgpdText('RG: SP-12.345.678-X; Agência: 0123-X, Conta Poupança: 12.345-6.\nLogin = teste.usuario\nNascida em 02/03/1990.');
  assert.match(result.sanitizedText, /RG: \[RG_OMITIDO\]; Agência: \[AGENCIA_OMITIDO\], Conta Poupança: \[CONTA_OMITIDO\]\./);
  assert.match(result.sanitizedText, /Login = \[LOGIN_OMITIDO\]/);
  assert.match(result.sanitizedText, /Nascida em \[DATA_NASCIMENTO_OMITIDO\]\./);
});
test('disabled categories leave their fields intact', () => {
  const result = sanitizeLgpdText(sample, { categories: { civil:false, contact:false, address:false, financial:false, credentials:false } });
  assert.equal(result.sanitizedText,sample);
  assert.equal(result.totalRedacted,0);
});
test('ordinary dates, unrelated numbers and empty labels remain unchanged', () => {
  const text='Reunião em 14/08/1988; protocolo 1234-5.\nLogin:\nPróxima etapa\nAgência:\nAtendimento amanhã';
  assert.equal(sanitizeLgpdText(text).sanitizedText,text);
});
