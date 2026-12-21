// Plain-Node checks for the spell checker helpers: node scripts/test-spell.mjs
import assert from 'node:assert/strict';
import { wordTokens, replaceWord } from '../src/js/spell.mjs';

const words = (text) => wordTokens(text).map((token) => token.word);

assert.deepEqual(words('Olá, mundo!'), ['Olá', 'mundo']);
assert.deepEqual(words('guarda-chuva e d’água'), ['guarda-chuva', 'e', 'd’água']);
assert.deepEqual(words(''), []);
assert.deepEqual(words('123 abc_123'), ['abc']);

assert.equal(replaceWord('isto erraddo aqui', 'erraddo', 'errado'), 'isto errado aqui');
assert.equal(replaceWord('Erraddo duas vezes, erraddo.', 'Erraddo', 'errado'), 'Errado duas vezes, erraddo.');
assert.equal(replaceWord('casa casaco casa', 'casa', 'lar'), 'lar casaco lar');
assert.equal(replaceWord('nada para trocar', 'xyz', 'abc'), 'nada para trocar');
assert.equal(replaceWord('texto', 'texto', ''), '');
assert.equal(replaceWord('ERRO aqui', 'ERRO', 'erro'), 'ERRO aqui');

console.log('spell: all checks passed');
