// Prompt building for the AI assistant (pure, testable).

export const TRANSLATE_LANGUAGES = [
  'inglês',
  'espanhol',
  'francês',
  'italiano',
  'alemão',
  'português',
];

const NOTE_LIMIT = 12000;

const SYSTEM_PROMPT = 'Você é o assistente de escrita do Vidro Notes, um bloco de notas. '
  + 'Responda em português do Brasil, a menos que a tarefa peça outro idioma. '
  + 'Seja claro e direto. Não invente fatos que não estejam na nota.';

function clipNote(note) {
  const text = String(note || '').trim();
  return text.length > NOTE_LIMIT ? `${text.slice(0, NOTE_LIMIT)}\n[…texto truncado…]` : text;
}

export function buildMessages({ action, note, question = '', language = 'inglês' }) {
  const quoted = `Nota:\n"""\n${clipNote(note)}\n"""`;
  let instruction;

  switch (action) {
    case 'summarize':
      instruction = `Resuma a nota abaixo em até 5 tópicos curtos.\n\n${quoted}`;
      break;
    case 'improve':
      instruction = 'Corrija ortografia, gramática e clareza da nota abaixo. Mantenha o sentido e o idioma original. '
        + `Devolva apenas o texto corrigido, sem explicações.\n\n${quoted}`;
      break;
    case 'continue':
      instruction = 'Continue a nota abaixo a partir de onde ela termina, mantendo o estilo e o idioma. '
        + `Devolva apenas a continuação.\n\n${quoted}`;
      break;
    case 'translate':
      instruction = `Traduza a nota abaixo para ${language}. Devolva apenas a tradução.\n\n${quoted}`;
      break;
    case 'title':
      instruction = `Crie um título curto (máximo 6 palavras) para a nota abaixo. Devolva apenas o título.\n\n${quoted}`;
      break;
    case 'ask':
      instruction = `Pergunta: ${String(question || '').trim()}\n\nUse a nota abaixo como contexto para responder.\n\n${quoted}`;
      break;
    default:
      throw new Error('Ação de IA desconhecida.');
  }

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: instruction },
  ];
}
