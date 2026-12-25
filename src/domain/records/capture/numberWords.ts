const ES_NUMBERS: Record<string, number> = {
  cero: 0,
  uno: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiun: 21,
  veintiuno: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
  cien: 100,
  ciento: 100,
  doscientos: 200,
  trescientos: 300,
  cuatrocientos: 400,
  quinientos: 500,
  seiscientos: 600,
  setecientos: 700,
  ochocientos: 800,
  novecientos: 900,
  mil: 1000,
};

const EN_NUMBERS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
  thousand: 1000,
};

const CONNECTORS = new Set(['y', 'and', 'con']);
const DECIMAL_CONNECTOR = 'con';

const isNumberWord = (word: string): boolean =>
  Object.prototype.hasOwnProperty.call(ES_NUMBERS, word) ||
  Object.prototype.hasOwnProperty.call(EN_NUMBERS, word);

const isConnector = (word: string): boolean => CONNECTORS.has(word);

const numberValue = (word: string): number | undefined =>
  ES_NUMBERS[word] ?? EN_NUMBERS[word];

export const parseNumberWords = (words: string[]): number | null => {
  if (words.length === 0) return null;

  const decimalIndex = words.indexOf(DECIMAL_CONNECTOR);
  if (decimalIndex >= 0) {
    const left = parseNumberWords(words.slice(0, decimalIndex));
    const right = parseNumberWords(words.slice(decimalIndex + 1));
    if (left === null || right === null) return null;
    return left + right / 100;
  }

  let total = 0;
  let current = 0;
  let seenNumber = false;

  for (const word of words) {
    if (word === 'y' || word === 'and') continue;
    const value = numberValue(word);
    if (value === undefined) return null;
    seenNumber = true;
    if (value === 100) {
      current = (current || 1) * 100;
    } else if (value === 1000) {
      total += (current || 1) * 1000;
      current = 0;
    } else {
      current += value;
    }
  }

  return seenNumber ? total + current : null;
};

/**
 * Replaces spoken numbers (Spanish and English) in normalized text with their
 * digits so the amount extractor can reuse `parseMoneyToCents`.
 * Example: "veinte con cincuenta super" -> "20.50 super".
 */
export const replaceSpokenNumbers = (text: string): string => {
  const wordPattern = /[a-z]+/g;
  const tokens: { word: string; start: number; end: number }[] = [];
  let match: RegExpExecArray | null;
  while ((match = wordPattern.exec(text))) {
    tokens.push({
      word: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  let output = '';
  let cursor = 0;
  let index = 0;

  while (index < tokens.length) {
    if (!isNumberWord(tokens[index].word)) {
      index += 1;
      continue;
    }

    let lastIndex = index;
    let scan = index + 1;
    while (scan < tokens.length) {
      const current = tokens[scan];
      const previous = tokens[scan - 1];
      if (current.start - previous.end > 1) break;
      if (isNumberWord(current.word)) {
        lastIndex = scan;
        scan += 1;
        continue;
      }
      if (
        isConnector(current.word) &&
        scan + 1 < tokens.length &&
        tokens[scan + 1].start - current.end <= 1 &&
        isNumberWord(tokens[scan + 1].word)
      ) {
        scan += 1;
        continue;
      }
      break;
    }

    const words = tokens
      .slice(index, lastIndex + 1)
      .map((token) => token.word);

    while (words.length > 0 && isConnector(words[words.length - 1])) {
      words.pop();
      lastIndex -= 1;
    }

    const value = parseNumberWords(words);
    if (value === null || words.length === 0) {
      index += 1;
      continue;
    }

    const formatted = Number.isInteger(value)
      ? String(value)
      : value.toFixed(2);
    output += text.slice(cursor, tokens[index].start) + formatted;
    cursor = tokens[lastIndex].end;
    index = lastIndex + 1;
  }

  output += text.slice(cursor);
  return output;
};
