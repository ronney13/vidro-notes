// Plain-Node checks for the AI prompt builder: node scripts/test-ai.mjs
import assert from 'node:assert/strict';
import { buildMessages, TRANSLATE_LANGUAGES } from '../src/js/ai.mjs';

const messages = buildMessages({ action: 'summarize', note: 'Minha nota' });
assert.equal(messages.length, 2);
assert.equal(messages[0].role, 'system');
assert.equal(messages[1].role, 'user');
assert.match(messages[1].content, /Resuma/);
assert.match(messages[1].content, /Minha nota/);

assert.match(buildMessages({ action: 'improve', note: 'x' })[1].content, /Corrija/);
assert.match(buildMessages({ action: 'continue', note: 'x' })[1].content, /Continue/);
assert.match(buildMessages({ action: 'translate', note: 'x', language: 'espanhol' })[1].content, /espanhol/);
assert.match(buildMessages({ action: 'title', note: 'x' })[1].content, /título/i);
assert.match(buildMessages({ action: 'ask', note: 'x', question: 'O que é isso?' })[1].content, /O que é isso\?/);

const long = 'a'.repeat(20000);
const clipped = buildMessages({ action: 'summarize', note: long })[1].content;
assert.ok(clipped.length < 13000);
assert.match(clipped, /texto truncado/);

assert.throws(() => buildMessages({ action: 'nope', note: 'x' }));
assert.ok(TRANSLATE_LANGUAGES.includes('português'));

console.log('ai: all checks passed');
