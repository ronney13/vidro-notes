// Plain-Node checks for the personalized Vosk grammar: node scripts/test-vocabulary.mjs
import assert from 'node:assert/strict';
import { collectVocabulary, buildDictationGrammar } from '../src/js/vocabulary.mjs';

const words = await collectVocabulary({
  notes: [
    { title: 'Projeto', body: 'Reunião com a equipe sobre o orçamento e o cronograma de entrega.' },
    { title: 'Ideias', body: 'Usar Vidro Notes para ditar anotações em português.' },
  ],
  personalWords: ['Xilofone', 'Aureliano'],
  corrections: [{ from: 'norte', to: 'Notes' }],
});

assert.ok(words.includes('xilofone'), 'personal words enter the vocabulary');
assert.ok(words.includes('aureliano'), 'personal words are normalized');
assert.ok(words.includes('orçamento'), 'note words enter the vocabulary');
assert.ok(words.includes('notes'), 'correction targets enter the vocabulary');
assert.equal(words.length, new Set(words).size, 'vocabulary has no duplicates');
assert.ok(words.includes('o') && words.includes('que'), 'core Portuguese words are present');

const grammar = JSON.parse(await buildDictationGrammar({
  notes: [{ title: 'Nota', body: 'orçamento' }],
  personalWords: ['Xilofone'],
  corrections: [{ from: 'norte', to: 'Notes' }],
}));

assert.ok(Array.isArray(grammar), 'Vosk expects a JSON array of phrase strings');
assert.ok(grammar.every((item) => typeof item === 'string' && item.length > 0), 'phrases are strings');
assert.ok(!grammar.some((item) => item.includes('[')), 'phrases are not nested arrays');
assert.ok(grammar.includes('xilofone'), 'personal words get extra weight');
assert.ok(grammar.includes('ponto final'), 'dictation commands are included');
assert.ok(grammar.filter((item) => item === 'xilofone').length > grammar.filter((item) => item === 'orçamento').length,
  'personal words outweigh note words');
assert.ok(grammar.filter((item) => item === 'de').length > grammar.filter((item) => item === 'orçamento').length,
  'function words outweigh rare note words');

console.log('vocabulary: ok');
