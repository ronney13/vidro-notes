// Plain-Node checks for the dictation helpers: node scripts/test-dictation.mjs
import assert from 'node:assert/strict';
import {
  applyCorrections,
  tokenizeCommand,
  joinTokens,
  startsSentence,
  capitalizeFirst,
  capitalizeSentences,
} from '../src/js/dictation.mjs';

const cases = [
  ['ponto final', '.'],
  ['Ponto final.', '.'],
  ['vírgula', ','],
  ['ponto', '.'],
  ['interrogação', '?'],
  ['Olá mundo ponto final', 'Olá mundo.'],
  ['primeira linha nova linha segunda linha', 'primeira linha\nsegunda linha'],
  ['isso é ótimo ponto de exclamação', 'isso é ótimo!'],
  ['sério ponto de interrogação', 'sério?'],
  ['novo parágrafo', '\n\n'],
  ['dois pontos', ':'],
  ['abre parênteses oi fecha parênteses', '(oi) '],
  ['O ponto é importante', 'O ponto é importante'],
];

for (const [input, expected] of cases) {
  const actual = joinTokens(tokenizeCommand(input));
  assert.equal(actual, expected, `"${input}" -> "${actual}" (esperado "${expected}")`);
}

assert.equal(joinTokens(['Olá', ',', 'mundo']), 'Olá, mundo');
assert.equal(joinTokens(['Olá', '.']), 'Olá.');
assert.equal(joinTokens(['Olá', '\n', 'mundo']), 'Olá\nmundo');
assert.equal(startsSentence(''), true);
assert.equal(startsSentence('Olá.'), true);
assert.equal(startsSentence('Olá'), false);
assert.equal(startsSentence('linha\n'), true);
assert.equal(capitalizeFirst('mundo'), 'Mundo');
assert.equal(capitalizeSentences('Olá. mundo\noutra'), 'Olá. Mundo\nOutra');

const rules = [{ from: 'norte', to: 'Notes' }];
assert.equal(applyCorrections('vidro norte', rules), 'vidro Notes');
assert.equal(applyCorrections('Norte é longe', rules), 'Notes é longe');
assert.equal(applyCorrections('nortear', rules), 'nortear');
assert.equal(applyCorrections('nova york', [{ from: 'nova york', to: 'New York' }]), 'New York');
assert.equal(applyCorrections('vós', [{ from: 'vós', to: 'voz' }]), 'voz');
assert.equal(applyCorrections('nada', []), 'nada');

console.log('dictation: all checks passed');
