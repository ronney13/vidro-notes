// Extract the word symbol table embedded in vosk-model-small-pt-0.3's Gr.fst
// and write a compact plain-text vocabulary used to filter personal grammars.
// Usage: node scripts/extract-vosk-words.mjs <path-to-Gr.fst> [out-file]
import fs from 'node:fs';

const [input, output = 'src/js/vosk-words.txt'] = process.argv.slice(2);
if (!input) {
  console.error('Usage: node scripts/extract-vosk-words.mjs <Gr.fst> [out-file]');
  process.exit(1);
}

const buf = fs.readFileSync(input);
// Kaldi writes symbol tables after the FST header, prefixed by kSymbolTableMagic.
const magic = Buffer.from([0x74, 0xfb, 0xb2, 0x7e]);
let pos = buf.indexOf(magic);
if (pos < 0) throw new Error('No Kaldi symbol table found in FST');
pos += magic.length;

const u32 = () => {
  const value = buf.readUInt32LE(pos);
  pos += 4;
  return value;
};
const u64 = () => {
  const value = Number(buf.readBigUInt64LE(pos));
  pos += 8;
  return value;
};
const readString = () => {
  const length = u32();
  const value = buf.toString('utf8', pos, pos + length);
  pos += length;
  return value;
};

const name = readString();
const count = u64();
const symbols = [];
for (let i = 0; i < count; i += 1) {
  const key = u64();
  const length = u32();
  const symbol = buf.toString('utf8', pos, pos + length);
  pos += length;
  symbols.push({ key, symbol });
}

console.error({ name, count, first: symbols.slice(0, 5), last: symbols.slice(-3) });
const words = symbols
  .map(({ symbol }) => symbol)
  .filter((word) => word && word !== '<eps>' && word !== '!SIL' && word !== '[unk]' && !word.startsWith('<'));
fs.writeFileSync(output, `${words.join('\n')}\n`, 'utf8');
console.error(`wrote ${words.length} model words to ${output}`);
