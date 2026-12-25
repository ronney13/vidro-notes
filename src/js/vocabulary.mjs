// Personalized vocabulary for offline Vosk dictation.
// Vosk's runtime grammar takes a JSON array of phrases, builds a small bigram
// language model from them and silently ignores tokens outside the acoustic
// model's word table. We ship the exact word table of vosk-model-small-pt-0.3
// (extracted from Gr.fst) so every phrase uses a spelling the model knows,
// combining common Portuguese words with the user's notes, personal words and
// "ouvido = escrito" corrections.
// Kept DOM-free so it can be unit tested under plain Node.

const CORE_WORDS = `
a o as os um uma uns umas e ou mas por para com sem sob sobre entre na no nas nos ao aos
de do da dos das deles delas seu sua seus suas meu minha meus minhas teu tua teus tuas
nosso nossa nossos nossas esse essa esses essas este esta estes estas aquele aquela
aqueles aquelas isto isso aquilo aqui ali lá onde quando como porque para que
sim não talvez também ainda já mais menos muito poucos pouca pouco muita muitos muitas
todo toda todos todas outro outra outros outras mesmo mesma mesmos mesmas
eu tu ele ela nós vós eles elas me te se nos vos lhes mim ti si
que quem qual quais cujo cuja quantos quantas quanto quanta
ser estar ter haver fazer ir vir dar ver saber poder querer precisar dever
poderá posso pode podem podia podiam poderiam será sou é são era eram foi foram
estou está estão estava estavam estive estiveram estaria estariam estiver
tenho tem têm tinha tinham tive tiveram teria teriam terei terá terão tivesse
faço faz fazem fazia faziam fiz fizeram farei faria faça façam fazer
vou vai vão ia iam fui foram iria iriam vá vamos indo ido
venho vem vêm vinha vinham vim vieram viria viriam venha chego chega chegam cheguei
dou dá dão dava davam dei deram daria dariam darei dará darão
vejo vê veem via viam vi viram veria veriam veja vejam visto
sei sabe sabem sabia sabiam soube souberam saberia saiba saibam
quero quer querem queria queriam quis quiseram quereria queira queiram
preciso precisa precisam precisava precisavam precisei precisaram precisarei
devo deve devem devia deviam devi deveram deveria deva devam
dizer fala falar falou falam falei falávamos falaram digo diz dizem disse disseram
falo falas fala falamos falais falam falando falado falava falavam falaria
pensar penso pensa pensam pensava pensei pensaram acho acha acham achei acharam
pensando pensado achava achavam acharia
saber sabemos conhecer conheço conhece conhecemos conhecia conheci
trabalhar trabalho trabalha trabalham trabalhava trabalhei trabalharam trabalhando trabalhado
estudar estudo estuda estudam estudava estudei estudaram estudando estudado
escrever escrevo escreve escrevem escrevia escrevi escreveram escrevendo escrito
ler leio lê leem lia li leram lendo lido
ouvir ouço ouve ouvem ouvia ouvi ouviram ouvindo ouvido
comer como come comem comia comi comeram comendo comido
beber bebo bebe bebem bebia bebi beberam bebendo bebido
abrir abro abre abrem abria abri abriram abrindo aberto
fechar fecho fecha fecham fechava fechei fecharam fechando fechado
mandar mando manda mandam mandava mandei mandaram
enviar envio envia enviam enviava enviei enviaram enviando enviado
receber recebo recebe recebem recebia recebi receberam recebendo recebido
pegar pego pega pegam pegava peguei pegaram pegando pego
colocar coloco coloca colocam colocava coloquei colocaram colocando colocado
deixar deixo deixa deixam deixava deixei deixaram deixando deixado
ficar fico fica ficam ficava fiquei ficaram ficando ficado
voltar volto volta voltam voltava voltei voltaram voltando voltado
entrar entro entra entram entrava entrei entraram entrando entrado
sair saio sai saem saía saí saíram saindo saído
subir subo sobe sobem subia subi subiram subindo subido
descer desço desce descem descia desci desceram descendo descido
passar passo passa passam passava passei passaram passando passado
gastar gasto gasta gastam gastava gastei gastaram
pagar pago paga pagam pagava paguei pagaram pagando pago
comprar compro compra compram comprava comprei compraram comprando comprado
vender vendo vende vendem vendia vendi venderam vendendo vendido
marcar marco marca marcam marcava marquei marcaram marcando marcado
revisar revisa revisei revisando revisado
confirmar confirmo confirma confirmam confirmava confirmei confirmaram
agendar agendo agenda agendei agendaram
lembrar lembro lembra lembram lembrava lembrei lembraram lembrando lembrado
esquecer esqueço esquece esquecem esquecia esqueci esqueceram
organizar organizo organiza organizam organizava organizei organizaram
resolver resolvo resolve resolvem resolvia resolvi resolveram resolvendo resolvido
explicar explico explica explicam explicava expliquei explicaram explicando explicado
entender entendo entende entendem entendia entendi entenderam entendendo entendido
acreditar acredito acredita acreditam acreditava acreditei acreditaram
parecer parece parecem parecia pareceu parecendo
gostar gosto gosta gostam gostava gostei gostaram gostando gostado
preferir prefiro prefere preferem preferia preferi preferiram
visitar visito visita visitam visitava visitei visitaram visitando visitado
ligar ligo liga ligam ligava liguei ligaram ligando ligado
atender atendo atende atendem atendia atendi atenderam atendendo atendido
ajudar ajudo ajuda ajudam ajudava ajudei ajudaram ajudando ajudado
tentar tento tenta tentam tentava tentei tentaram tentando tentado
terminar termino termina terminam terminava terminei terminaram terminando terminado
começar começo começa começam começava comecei começaram começando começado
continuar continuo continua continuam continuava continuei continuaram continuando continuado
parar paro para param parava parei pararam parando parado
ninguém algo alguma algum alguns algumas nada nenhum nenhuma
tudo sempre nunca jamais enquanto durante depois antes então portanto assim
agora hoje amanhã ontem hoje cedo tarde noite manhã madrugada dia dias
semana semanas mês meses ano anos hora horas minuto minutos segundo segundos
segunda terça quarta quinta sexta sábado domingo
janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro
primeiro segunda último próximo anterior seguinte
casa trabalho escritório reunião projeto tarefa nota notas ideia ideias
texto documento arquivo pasta mensagem email correio telefone celular
computador tela teclado mouse microfone internet senha usuário usuários
vidro notes aplicativo sistema janela botão menu ajustes configuração
nome sobrenome endereço contato pessoa cliente equipe time
empresa produto serviço proposta orçamento contrato relatório apresentação
slides planilha tabela gráfico dados resultado resultados meta objetivo
prazo entrega cronograma agenda compromisso evento visita chamada
café almoço jantar comida restaurante mercado compras cartão dinheiro preço valor
cidade estado país rua avenida bairro número bloco sala andar
porta mesa cadeira luz água ar vento chuva sol frio calor tempo clima
vida saúde médico remédio exame consulta hospital academia exercício
música livro filme série jogo foto imagem vídeo áudio voz fala palavra letra
português portuguesa brasil brasileiro brasileira inglês espanhol
bom boa bons boas melhor pior ruim ótimo excelente perfeito
grande pequeno médio alto baixo longo curto novo velho limpo sujo
rápido devagar depressa fácil difícil simples complexo
claro escuro bonito feio forte fraco quente doce salgado
importante urgente necessário possível impossível suficiente
número zero um dois três quatro cinco seis sete oito nove dez
onze doze treze catorze quinze dezesseis dezessete dezoito dezenove vinte
trinta quarenta cinquenta sessenta setenta oitenta noventa cem mil
milhão bilhão terceiro quarto quinto
ponto vírgula dois pontos ponto final interrogação exclamação
nova linha novo parágrafo parêntese abre parêntese fecha travessão
código chave link site python
banco conta pagamento transferência boleto fatura recibo nota fiscal
olá oi bom dia boa tarde boa noite obrigado obrigada por favor desculpa
tudo bem como vai tudo ótimo até logo até breve
estou falando para escrever uma nota por voz testando o reconhecimento
quero fazer uma anotação sobre o que foi dito na reunião
isso é ótimo muito bom exatamente correto errado verdadeiro falso
preciso lembrar preciso fazer vamos ver vamos fazer
pode ser pode ficar não tem problema sem problemas
`.trim().split(/\s+/).filter(Boolean);

const FUNCTION_WORDS = new Set(`
a o as os um uma uns umas e ou mas por para com sem sob sobre entre na no nas nos ao aos
de do da dos das que quem se não sim me te nos vos lhe lhes eu tu ele ela nós eles elas
meu minha seu sua nosso nossa esse essa este esta isto isso aqui ali lá onde quando como
porque já mais menos muito pouco todo toda todos todas outro outra
`.trim().split(/\s+/));

const COMMAND_PHRASES = [
  ['ponto', 'final'],
  ['ponto', 'de', 'interrogação'],
  ['ponto', 'de', 'interrogacao'],
  ['ponto', 'de', 'exclamação'],
  ['ponto', 'de', 'exclamacao'],
  ['nova', 'linha'],
  ['novo', 'parágrafo'],
  ['novo', 'paragrafo'],
  ['dois', 'pontos'],
  ['abre', 'parênteses'],
  ['abre', 'parenteses'],
  ['fecha', 'parênteses'],
  ['fecha', 'parenteses'],
  ['vírgula'],
  ['virgula'],
  ['travessão'],
  ['travessao'],
];

// Natural multi-word sentences: single-word phrases alone give the LM no
// word-order context, so common sequences need explicit phrases to survive.
const COMMON_PHRASES = [
  'olá tudo bem',
  'bom dia boa tarde boa noite',
  'este é um teste',
  'isso é importante',
  'preciso lembrar de fazer isso',
  'vou fazer isso depois',
  'vamos ver o que acontece',
  'não tem problema',
  'pode ser assim',
  'estou falando para escrever uma nota',
  'quero fazer uma anotação sobre isso',
  'anotar para revisar depois',
  'reunião com a equipe',
  'prazo de entrega do projeto',
  'orçamento do projeto',
  'não se esqueça de ligar para ele',
  'por favor me avise quando terminar',
  'obrigado pela ajuda',
  'até logo até mais',
  'o que você acha disso',
  'como vai você hoje',
  'tudo bem com você',
  'quero marcar uma reunião',
  'precisamos revisar o documento',
  'vou enviar a mensagem agora',
  'pode me passar o contato dele',
  'vamos combinar um horário',
  'isso ficou muito bom',
  'não consegui entender ainda',
  'depois eu te falo sobre isso',
];

const MIN_NOTE_WORD_LENGTH = 3;
const MAX_TOTAL_WORDS = 3500;

export function normalizeToken(raw) {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')
    .replace(/[’]/g, "'");
}

function foldAccents(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/gu, '');
}

let vocabularyPromise = null;

async function readModelWordsFile() {
  // Vite bundles the raw text for the renderer; plain Node (unit tests) reads
  // the same file from disk so both run against the exact model word table.
  if (typeof window === 'undefined') {
    const { readFile } = await import('node:' + 'fs/promises');
    const { fileURLToPath } = await import('node:' + 'url');
    const { join, dirname } = await import('node:' + 'path');
    return readFile(join(dirname(fileURLToPath(import.meta.url)), 'vosk-words.txt'), 'utf8');
  }
  const { default: text } = await import('./vosk-words.txt?raw');
  return text;
}

// Loaded on demand when dictation starts; ~99k words of vosk-model-small-pt-0.3.
export function loadModelVocabulary() {
  if (!vocabularyPromise) {
    vocabularyPromise = readModelWordsFile()
      .then((text) => {
        const exact = new Set(text.split(/\r?\n/).filter(Boolean));
        const folded = new Map();
        for (const word of exact) {
          const key = foldAccents(word);
          if (!folded.has(key)) folded.set(key, word);
        }
        return { exact, folded };
      })
      .catch((error) => {
        vocabularyPromise = null;
        throw error;
      });
  }
  return vocabularyPromise;
}

function resolveWord(raw, vocab) {
  const clean = normalizeToken(raw);
  if (!clean) return null;
  if (vocab.exact.has(clean)) return clean;
  return vocab.folded.get(foldAccents(clean)) || null;
}

function extractNoteWords(notes) {
  const counts = new Map();
  for (const note of notes) {
    if (!note || typeof note !== 'object') continue;
    const text = `${note.title || ''} ${note.body || ''} ${(note.tags || []).join(' ')}`;
    for (const raw of text.split(/[^\p{L}']+/u)) {
      const word = normalizeToken(raw);
      if (word.length < MIN_NOTE_WORD_LENGTH) continue;
      counts.set(word, (counts.get(word) || 0) + 1);
    }
  }
  // Most frequent first; ties keep discovery order (recent notes first).
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word);
}

function collectVocabularyDetailed(options = {}, vocab) {
  const words = new Set();
  const add = (raw) => {
    const resolved = resolveWord(raw, vocab);
    if (resolved) words.add(resolved);
    return resolved;
  };

  for (const word of CORE_WORDS) add(word);
  for (const word of options.personalWords || []) add(word);
  const priority = new Set();
  for (const word of options.personalWords || []) {
    const resolved = add(word);
    if (resolved) priority.add(resolved);
  }
  for (const rule of options.corrections || []) {
    for (const value of [rule?.from, rule?.to]) {
      for (const token of String(value || '').split(/[^\p{L}']+/u)) {
        const resolved = add(token);
        if (resolved) priority.add(resolved);
      }
    }
  }
  // Personal words and corrections take precedence over note frequency.
  const priorityCount = words.size;
  for (const word of extractNoteWords(options.notes || [])) {
    if (words.size >= MAX_TOTAL_WORDS) break;
    add(word);
  }
  const all = [...words];
  if (all.length > MAX_TOTAL_WORDS) return { words: all.slice(0, priorityCount), priority };
  return { words: all, priority };
}

export async function collectVocabulary(options = {}) {
  const vocab = await loadModelVocabulary();
  return collectVocabularyDetailed(options, vocab).words;
}

export async function buildDictationGrammar(options = {}) {
  const vocab = await loadModelVocabulary();
  const { words, priority } = collectVocabularyDetailed(options, vocab);
  const core = new Set(CORE_WORDS.map((w) => resolveWord(w, vocab)).filter(Boolean));

  // Vosk's UpdateGrammarFst expects a JSON array of space-separated phrase
  // strings (each string is one LM "sentence"), not nested arrays. Repeating
  // function words and personal terms gives them a stronger prior than rare
  // note words, closer to natural Portuguese.
  const phrases = [];
  for (const word of words) {
    const weight = priority.has(word) ? 6 : FUNCTION_WORDS.has(word) ? 4 : core.has(word) ? 2 : 1;
    for (let i = 0; i < weight; i += 1) phrases.push(word);
  }
  for (const phrase of COMMAND_PHRASES) {
    const resolved = phrase.map((token) => resolveWord(token, vocab));
    if (resolved.some((token) => !token)) continue;
    for (let i = 0; i < 3; i += 1) phrases.push(resolved.join(' '));
  }
  const addPhrase = (tokens, weight) => {
    const resolved = tokens.map((token) => resolveWord(token, vocab));
    if (resolved.some((token) => !token)) return;
    for (let i = 0; i < weight; i += 1) phrases.push(resolved.join(' '));
  };
  for (const sentence of COMMON_PHRASES) addPhrase(sentence.split(' '), 3);
  // Bigrams from the user's own notes preserve their word order (names,
  // projects, recurring expressions) better than single words alone.
  const bigramCounts = new Map();
  for (const note of options.notes || []) {
    if (!note || typeof note !== 'object') continue;
    const tokens = String(note.body || '')
      .split(/[^\p{L}']+/u)
      .map((token) => resolveWord(token, vocab))
      .filter(Boolean);
    for (let i = 0; i + 1 < tokens.length; i += 1) {
      const key = `${tokens[i]} ${tokens[i + 1]}`;
      bigramCounts.set(key, Math.min(3, (bigramCounts.get(key) || 0) + 1));
    }
  }
  for (const [bigram, count] of bigramCounts) {
    for (let i = 0; i < count; i += 1) phrases.push(bigram);
  }
  return JSON.stringify(phrases);
}
