// Word-range helpers for the spell checker UI (pure, no browser APIs).

const WORD_PATTERN = /[\p{L}]+(?:['’-][\p{L}]+)*/gu;

export function wordTokens(text) {
  const value = String(text || '');
  const tokens = [];
  for (const match of value.matchAll(WORD_PATTERN)) {
    tokens.push({ word: match[0], start: match.index, end: match.index + match[0].length });
  }
  return tokens;
}

export function replaceWord(text, word, replacement) {
  const value = String(text || '');
  const tokens = wordTokens(value).filter((token) => token.word === word);
  if (!tokens.length) return value;

  let next = String(replacement ?? '');
  // Keep the capitalization of the original word.
  if (word.length > 1 && word === word.toUpperCase() && /\p{L}/u.test(word)) {
    next = next.toUpperCase();
  } else if (/^\p{Lu}/u.test(word) && /^\p{Ll}/u.test(next)) {
    next = next.charAt(0).toUpperCase() + next.slice(1);
  }

  let result = value;
  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    const token = tokens[index];
    result = result.slice(0, token.start) + next + result.slice(token.end);
  }
  return result;
}
