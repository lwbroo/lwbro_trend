import { characters, phrases } from './vendor/opencc/dictionary.mjs';

const dictionary = new Map((characters + '\n' + phrases).split('\n').map(row => row.split('\t')));
// Shared script characters must retain their chart meaning, including isolated branches.
for (const term of ['丑', '干', '天干', '地支', '干支', '十神', '五行', '宮位', '主星', '四化', '子丑', '丑土', '丑宮']) dictionary.set(term, term);
const maxLength = Math.max(...Array.from(dictionary.keys(), key => key.length));

export function toTraditional(text) {
  let out = '';
  for (let i = 0; i < text.length;) {
    let size = Math.min(maxLength, text.length - i), match;
    for (; size > 0; size--) {
      match = dictionary.get(text.slice(i, i + size));
      if (match !== undefined) break;
    }
    out += match === undefined ? text[i] : match;
    i += size || 1;
  }
  return out;
}
