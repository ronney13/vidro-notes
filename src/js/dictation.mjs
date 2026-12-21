// Dictation text helpers: command words, spacing and capitalization.
// Kept free of DOM/browser APIs so it can be unit tested with plain Node.

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Applies user-defined "heard = written" rules as whole words/phrases,
// case-insensitively. Example: [{ from: 'norte', to: 'Notes' }].
export function applyCorrections(text, rules) {
  let result = String(text || '');
  if (!Array.isArray(rules)) return result;
  for (const rule of rules) {
    if (!rule || typeof rule.from !== 'string' || typeof rule.to !== 'string' || !rule.from.trim()) continue;
    const pattern = new RegExp(
      `(^|[\\s\\p{P}])(${escapeRegExp(rule.from.trim())})(?=$|[\\s\\p{P}])`,
      'giu',
    );
    result = result.replace(pattern, (match, prefix) => `${prefix}${rule.to}`);
  }
  return result;
}

export function normalizeSpeech(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,!?;:]+$/g, '')
    .trim();
}

// Multi-word commands are recognized anywhere in an utterance, so pausing
// between "ponto" and "final" no longer breaks the command.
const INLINE_COMMANDS = [
  ['ponto de interrogacao', '?'],
  ['ponto de exclamacao', '!'],
  ['novo paragrafo', '\n\n'],
  ['ponto final', '.'],
  ['nova linha', '\n'],
  ['dois pontos', ':'],
  ['abre parenteses', '('],
  ['fecha parenteses', ')'],
  ['virgula', ','],
  ['travessao', '—'],
];

// Single words only count as commands when they are the whole utterance,
// otherwise ordinary words like "ponto" would be replaced by punctuation.
const WHOLE_COMMANDS = new Map([
  ...INLINE_COMMANDS,
  ['ponto', '.'],
  ['interrogacao', '?'],
  ['exclamacao', '!'],
]);

export function tokenizeCommand(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return [];

  const whole = WHOLE_COMMANDS.get(normalizeSpeech(trimmed));
  if (whole !== undefined) return [whole];

  const tokens = trimmed.split(/\s+/);
  const normalized = tokens.map((token) => normalizeSpeech(token));
  const output = [];
  let index = 0;

  while (index < tokens.length) {
    let matched = false;
    for (const [phrase, replacement] of INLINE_COMMANDS) {
      const words = phrase.split(' ');
      if (index + words.length > tokens.length) continue;
      let matches = true;
      for (let offset = 0; offset < words.length; offset += 1) {
        if (normalized[index + offset] !== words[offset]) {
          matches = false;
          break;
        }
      }
      if (matches) {
        output.push(replacement);
        index += words.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      output.push(tokens[index]);
      index += 1;
    }
  }
  return output;
}

export function joinTokens(tokens) {
  let result = '';
  for (const token of tokens) {
    if (token === '\n' || token === '\n\n') {
      result = result.replace(/[ \t]+$/g, '') + token;
    } else if (/^[.,!?;:]$/.test(token)) {
      result = result.replace(/[ \t]+$/g, '') + token;
    } else if (token === '(') {
      result = result.replace(/[ \t]+$/g, '') + (result && !/[\s\n]$/.test(result) ? ' ' : '') + '(';
    } else if (token === ')') {
      result = result.replace(/[ \t]+$/g, '') + ') ';
    } else if (token === '—') {
      result = result.replace(/[ \t]+$/g, '') + (result && !/[\s\n]$/.test(result) ? ' ' : '') + '— ';
    } else if (!result) {
      result = token;
    } else if (/[\s\n(—]$/.test(result)) {
      result += token;
    } else {
      result += ` ${token}`;
    }
  }
  return result;
}

export function startsSentence(context) {
  const text = String(context || '');
  if (!text.trim()) return true;
  return /[.!?]$/.test(text.trimEnd()) || /\n$/.test(text);
}

export function capitalizeFirst(text) {
  return String(text).replace(/^(\P{L}*)(\p{L})/u, (match, prefix, letter) => prefix + letter.toUpperCase());
}

export function capitalizeSentences(text) {
  return String(text).replace(/([.!?]\s+|\n)(\p{L})/gu, (match, prefix, letter) => prefix + letter.toUpperCase());
}
