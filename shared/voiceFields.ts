// تحويل الكلام العربي المفرّغ إلى حقول إعلان ملابس منظمة.
// كل ما في هذا الملف محلي بالكامل: بلا شبكة وبلا مفاتيح وبلا حفظ.

export interface VoiceAdFields {
  productCode: string;
  productName: string;
  price: string;
  oldPrice: string;
  discount: string;
  quantity: string;
  colors: string[];
  sizes: string[];
  ageFrom: string;
  ageTo: string;
  campaign: string;
  notes: string;
}

export const EMPTY_VOICE_FIELDS: VoiceAdFields = {
  productCode: '',
  productName: '',
  price: '',
  oldPrice: '',
  discount: '',
  quantity: '',
  colors: [],
  sizes: [],
  ageFrom: '',
  ageTo: '',
  campaign: '',
  notes: '',
};

const AR_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EXT_AR_INDIC = '۰۱۲۳۴۵۶۷۸۹';

/** تطبيع عربي خفيف للمطابقة فقط: يوحّد الألف والياء والتاء المربوطة ويحوّل الأرقام العربية إلى إنجليزية. */
export function normalizeArabicWords(text: string): string {
  return text
    .replace(/[ً-ْٰ]/g, '')
    .replace(/ـ/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, d => String(AR_INDIC.indexOf(d)))
    .replace(/[۰-۹]/g, d => String(EXT_AR_INDIC.indexOf(d)))
    .replace(/[،,؛;:.!؟?«»"'“”()\[\]*~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function voiceTokens(text: string): string[] {
  const normalized = normalizeArabicWords(text);
  return normalized ? normalized.split(' ').filter(Boolean) : [];
}

const UNITS: Record<string, number> = {
  'واحد': 1, 'واحده': 1, 'احد': 1, 'احدي': 1, 'اثنين': 2, 'اثنان': 2, 'ثنين': 2,
  'ثلاث': 3, 'ثلاثه': 3, 'اربع': 4, 'اربعه': 4, 'خمس': 5, 'خمسه': 5,
  'ست': 6, 'سته': 6, 'سبع': 7, 'سبعه': 7, 'ثمان': 8, 'ثماني': 8, 'ثمانيه': 8,
  'تسع': 9, 'تسعه': 9,
};
const TEENS: Record<string, number> = {
  'حداشر': 11, 'حدعشر': 11, 'طاشر': 12, 'تاشر': 12, 'اثنعشر': 12, 'اثناعشر': 12, 'اثناشر': 12,
  'ثلاثطاشر': 13, 'ثلاثتاشر': 13, 'اربعطاشر': 14, 'اربعتاشر': 14,
  'خمسطاشر': 15, 'خمستاشر': 15, 'سطعشر': 16, 'ستاشر': 16,
  'سبعطاشر': 17, 'سبعتاشر': 17, 'ثمانطاشر': 18, 'ثمانتاشر': 18, 'تسعطاشر': 19, 'تسعتاشر': 19,
};
const TENS: Record<string, number> = {
  'عشر': 10, 'عشره': 10, 'اشر': 10, 'عشرين': 20, 'ثلاثين': 30, 'اربعين': 40, 'خمسين': 50,
  'ستين': 60, 'سبعين': 70, 'ثمانين': 80, 'تسعين': 90,
};
const HUNDREDS: Record<string, number> = {
  'ميه': 100, 'مئه': 100, 'مائه': 100, 'مايه': 100, 'ميتين': 200,
  'ثلاثميه': 300, 'اربعميه': 400, 'خمسميه': 500, 'ستميه': 600,
  'سبعميه': 700, 'ثمانميه': 800, 'تسعميه': 900,
};

type NumberKind = 'unit' | 'teen' | 'ten' | 'hundred' | 'thousand' | 'two-thousand' | 'thousands';

function lookupNumberWord(token: string): { value: number; kind: NumberKind } | null {
  if (token in UNITS) return { value: UNITS[token], kind: 'unit' };
  if (token in TEENS) return { value: TEENS[token], kind: 'teen' };
  if (token in TENS) return { value: TENS[token], kind: 'ten' };
  if (token in HUNDREDS) return { value: HUNDREDS[token], kind: 'hundred' };
  if (token === 'الف') return { value: 1000, kind: 'thousand' };
  if (token === 'الفين') return { value: 2000, kind: 'two-thousand' };
  if (token === 'الاف') return { value: 1000, kind: 'thousands' };
  return null;
}

const GLUE_PREFIXES = ['وال', 'و', 'ب', 'ل', 'ف'];

/** يطابق كلمة رقم حتى لو التصقت بها حروف مثل «بخمسطاشر» و«وعشرين». */
function numberWord(token: string): { value: number; kind: NumberKind } | null {
  const direct = lookupNumberWord(token);
  if (direct) return direct;
  for (const prefix of GLUE_PREFIXES) {
    if (token.length > prefix.length + 1 && token.startsWith(prefix)) {
      const stripped = lookupNumberWord(token.slice(prefix.length));
      if (stripped) return stripped;
    }
  }
  return null;
}

function digitValue(token: string): number | null {
  // التصاق حروف مثل «و26» و«ب5000»: تُزال البادئة عندما يليها رقم مباشرة.
  let stripped = token;
  for (const prefix of GLUE_PREFIXES) {
    if (stripped.length > prefix.length + 1 && stripped.startsWith(prefix) && /[0-9]/.test(stripped[prefix.length])) {
      stripped = stripped.slice(prefix.length);
      break;
    }
  }
  const cleaned = stripped.replace(/[,٬]/g, '').replace(/[%٪]$/, '');
  if (/^[0-9]+$/.test(cleaned)) return parseInt(cleaned, 10);
  const withThousand = cleaned.match(/^([0-9]+)(الف|الفين|الاف)$/);
  if (withThousand) {
    const base = parseInt(withThousand[1], 10);
    return withThousand[2] === 'الفين' ? base * 2000 : base * 1000;
  }
  return null;
}

export interface AmountHit {
  value: number;
  /** فهرس أول رمز في المقطع الرقمي داخل قائمة رموز النص المطبّع. */
  start: number;
  /** فهرس آخر رمز في المقطع. */
  end: number;
  /** هل طُبّق معامل الألف داخل المقطع؟ */
  scaled: boolean;
}

type LastKind = NumberKind | 'digit' | null;

/** هل يكمل هذا الرمز المقطع الرقمي الحالي حسب قواعد التركيب العربية؟ */
function continuesRun(kind: NumberKind | 'digit', lastKind: LastKind): boolean {
  if (lastKind === null) return true;
  if (kind === 'thousand' || kind === 'two-thousand' || kind === 'thousands') return true;
  if (kind === 'digit') return lastKind === 'thousand' || lastKind === 'two-thousand' || lastKind === 'thousands';
  if (kind === 'ten') return lastKind === 'unit' || lastKind === 'hundred';
  if (kind === 'unit') return lastKind === 'hundred' || lastKind === 'thousand' || lastKind === 'two-thousand' || lastKind === 'thousands';
  if (kind === 'hundred') return lastKind === 'thousand' || lastKind === 'two-thousand' || lastKind === 'thousands';
  return false; // teen بعد أي شيء يبدأ مقطعاً جديداً
}

/** يستخرج المقاطع الرقمية (كلمات أو أرقام) من نص عربي، ويحوّل كلمات مثل «حداشر ألف» إلى 11000. */
export function extractAmounts(text: string): AmountHit[] {
  const tokens = voiceTokens(text);
  const hits: AmountHit[] = [];
  let i = 0;
  while (i < tokens.length) {
    const first = numberWord(tokens[i]);
    const firstDigit = digitValue(tokens[i]);
    if (!first && firstDigit === null) { i++; continue; }

    let current = 0;
    let total = 0;
    let scaled = false;
    let lastKind: LastKind = null;
    let j = i;

    while (j < tokens.length) {
      const token = tokens[j];
      if (token === 'و' || token === 'وال') {
        if (lastKind !== null && j + 1 < tokens.length) {
          const nextWord = numberWord(tokens[j + 1]);
          const nextDigit = digitValue(tokens[j + 1]);
          const nextKind: NumberKind | 'digit' | null = nextWord ? nextWord.kind : (nextDigit !== null ? 'digit' : null);
          if (nextKind && continuesRun(nextKind, lastKind)) { j++; continue; }
        }
        break;
      }
      const word = numberWord(token);
      const digit = digitValue(token);
      if (!word && digit === null) break;
      const kind: NumberKind | 'digit' = word ? word.kind : 'digit';
      if (lastKind !== null && !continuesRun(kind, lastKind)) break;

      if (word && (kind === 'thousand' || kind === 'two-thousand' || kind === 'thousands')) {
        const base = current === 0 ? 1 : current;
        current = base * word.value;
        total += current;
        current = 0;
        scaled = true;
      } else if (kind === 'digit' && digit !== null) {
        if (/الف|الفين|الاف/.test(token)) { total += digit; scaled = true; }
        else { current += digit; }
      } else if (word) {
        current += word.value;
      }
      lastKind = kind;
      j++;
    }

    hits.push({ value: total + current, start: i, end: j - 1, scaled });
    i = Math.max(j, i + 1);
  }
  return hits;
}

/** تحويل كلمات الأرقام العربية في عبارة قصيرة إلى رقم، أو null إن لم تكن أرقاماً. */
export function arabicWordsToNumber(text: string): number | null {
  const hits = extractAmounts(text);
  const tokens = voiceTokens(text);
  if (hits.length === 1 && hits[0].start === 0 && hits[0].end === tokens.length - 1) return hits[0].value;
  return null;
}

const COLOR_WORDS: Record<string, string> = {
  'احمر': 'أحمر', 'حمر': 'أحمر', 'ازرق': 'أزرق', 'اخضر': 'أخضر', 'اصفر': 'أصفر',
  'اسود': 'أسود', 'سود': 'أسود', 'ابيض': 'أبيض', 'زهري': 'زهري', 'وردي': 'وردي',
  'برتقالي': 'برتقالي', 'بنفسجي': 'بنفسجي', 'رمادي': 'رمادي', 'بني': 'بني',
  'سماوي': 'سماوي', 'كحلي': 'كحلي', 'ذهبي': 'ذهبي', 'فضي': 'فضي', 'بيج': 'بيج',
  'عنابي': 'عنابي', 'فوشي': 'فوشي', 'نيلي': 'نيلي', 'موف': 'موف', 'كريمي': 'كريمي',
  'خمري': 'خمري', 'تركواز': 'تركواز', 'زيتي': 'زيتي', 'بنفسج': 'بنفسجي',
  // الصيغ المؤنثة الشائعة في الكلام: «سوداء» و«حمراء»…
  'سوداء': 'أسود', 'حمراء': 'أحمر', 'بيضاء': 'أبيض',
  'صفراء': 'أصفر', 'خضراء': 'أخضر', 'زرقاء': 'أزرق',
};

/** إيموجي لكل لون من القائمة البيضاء الآمنة لأندرويد في shared/marketingText. */
export const VOICE_COLOR_EMOJI: Record<string, string> = {
  'أحمر': '❤', 'عنابي': '❤', 'خمري': '❤',
  'أزرق': '💙', 'سماوي': '💙', 'كحلي': '💙', 'نيلي': '💙', 'تركواز': '💙',
  'أخضر': '💚', 'زيتي': '💚',
  'أصفر': '💛', 'بيج': '💛',
  'برتقالي': '🧡', 'بني': '🧡',
  'بنفسجي': '💜', 'موف': '💜',
  'أبيض': '🤍', 'كريمي': '🤍', 'فضي': '🤍', 'رمادي': '🤍',
  'ذهبي': '⭐',
  'زهري': '🌸', 'وردي': '🌸', 'فوشي': '🌸',
  'أسود': '🌙',
};

const COLOR_PREFIXES = ['وال', 'ال', 'و', 'ب', 'ل', 'ف'];

export function colorWord(token: string): string | null {
  if (token in COLOR_WORDS) return COLOR_WORDS[token];
  // «ال» التعريف شائعة في الكلام («الأصفر») وتُزال مثل بقية الحروف الملتصقة.
  for (const prefix of COLOR_PREFIXES) {
    if (token.length > prefix.length + 1 && token.startsWith(prefix)) {
      const stripped = COLOR_WORDS[token.slice(prefix.length)];
      if (stripped) return stripped;
    }
  }
  return null;
}

const GARMENT_WORDS = new Set([
  'طقم', 'اطقم', 'فستان', 'فساتين', 'عبايه', 'عبايه', 'بلوزه', 'تنوره', 'جاكيت',
  'بنطلون', 'بنطال', 'قميص', 'تيشيرت', 'شيله', 'نقاب', 'حجاب', 'بيجاما', 'بيجامه',
  'بدله', 'ستره', 'معطف', 'جلابيه', 'تونك', 'كارديغان', 'ملابس', 'قطعه', 'فوطه',
  'سديري', 'بالطو', 'جينز', 'شورت', 'عباه', 'دراعه', 'مريول', 'سالوبيت',
]);

const FIELD_STOP_WORDS = new Set([
  'مقاس', 'مقاسات', 'عمر', 'سنوات', 'سنه', 'السعر', 'سعر', 'سعرها', 'خصم', 'كان',
  'بدل', 'بدلا', 'القديم', 'قبل', 'ريال', 'الي', 'الى', 'الف', 'الفين', 'الاف',
  'ب', 'بس', 'فقط', 'اللون', 'الوان', 'لون', 'كود', 'عرض', 'عروض',
  'الكميه', 'كميه', 'العدد', 'عدد', 'متوفر', 'متوفره', 'لدينا',
]);

const CAMPAIGN_PATTERNS: Array<{ match: RegExp; label: string }> = [
  { match: /نهايه السنه/, label: 'عروض نهاية السنة' },
  { match: /نهايه العام/, label: 'عروض نهاية العام' },
  { match: /تصفيه/, label: 'عروض التصفية' },
  { match: /عيد الفطر/, label: 'عروض عيد الفطر' },
  { match: /عيد الاضحي/, label: 'عروض عيد الأضحى' },
  { match: /رمضان/, label: 'عروض رمضان' },
  { match: /وصل جديد/, label: 'وصل حديثاً' },
  { match: /تشكيله جديده/, label: 'تشكيلة جديدة' },
];

const SIZE_LETTERS = /^(xs|s|m|l|xl|xxl|xxxl|2xl|3xl|4xl)$/i;
const OLD_PRICE_HINTS = new Set(['كان', 'بدل', 'بدلا', 'القديم', 'قبل']);
const QUANTITY_PREV_HINTS = new Set(['الكميه', 'كميه', 'العدد', 'عدد']);
const QUANTITY_NEXT_HINTS = new Set(['قطعه', 'قطع', 'حبه', 'حبات']);

const SIZE_ANCHOR_WORDS = new Set(['مقاس', 'مقاسات', 'مقاسا']);

/** يتعرف إلى كلمة المقاس حتى مع «ال» التعريف أو الواو الملتصقة («المقاسات»، «والمقاس»). */
function sizeAnchorWord(token: string): boolean {
  if (SIZE_ANCHOR_WORDS.has(token)) return true;
  return SIZE_ANCHOR_WORDS.has(token.replace(/^(وال|ال|و)/, ''));
}

/** مقاسات مسماة شائعة في الكلام اليمني: صغير ووسط/متوسط وكبير بصيغتيهما. */
const NAMED_SIZE_WORDS: Record<string, string> = {
  'صغير': 'صغير', 'صغيره': 'صغير',
  'وسط': 'وسط', 'وسطه': 'وسط',
  'متوسط': 'متوسط', 'متوسطه': 'متوسط',
  'كبير': 'كبير', 'كبيره': 'كبير',
};

export function namedSizeWord(token: string): string | null {
  if (token in NAMED_SIZE_WORDS) return NAMED_SIZE_WORDS[token];
  for (const prefix of ['وال', 'و']) {
    if (token.length > prefix.length + 1 && token.startsWith(prefix)) {
      const stripped = NAMED_SIZE_WORDS[token.slice(prefix.length)];
      if (stripped) return stripped;
    }
  }
  return null;
}
const AGE_JOINERS = new Set(['من', 'الي', 'الى', 'حتي', 'لحد', 'ل']);
const AGE_WORDS = new Set(['سنوات', 'سنه', 'عام', 'اعوام']);

/** يحوّل التفريغ الصوتي العربي إلى حقول الإعلان. دفاعي بالكامل: لا يرمي أخطاءً أبداً. */
export function parseVoiceTranscript(transcript: string): VoiceAdFields {
  const fields: VoiceAdFields = { ...EMPTY_VOICE_FIELDS, colors: [], sizes: [] };
  if (typeof transcript !== 'string') return fields;
  const clean = transcript.replace(/\s+/g, ' ').trim();
  if (!clean) return fields;

  try {
    const tokens = voiceTokens(clean);
    const originalTokens = clean.split(' ').filter(Boolean);

    // 1. كود القطعة مثل E193
    const codeMatch = clean.match(/(?:^|[\s،,])([A-Za-z]{1,4}\s?-?\s?[0-9]{2,4})(?:$|[\s،,])/);
    if (codeMatch) fields.productCode = codeMatch[1].replace(/[\s-]+/g, '').toUpperCase();

    // 2. المقاطع الرقمية وتصنيفها
    const hits = extractAmounts(clean);
    const claimed = new Set<number>();
    const prevToken = (hit: AmountHit) => (hit.start > 0 ? tokens[hit.start - 1] : '');
    const nextToken = (hit: AmountHit) => (hit.end + 1 < tokens.length ? tokens[hit.end + 1] : '');

    // 2أ. السعر القديم: «كان بخمسطاشر ألف»
    for (let k = 0; k < hits.length; k++) {
      if (claimed.has(k)) continue;
      const prev = prevToken(hits[k]);
      const prevStripped = prev.replace(/^(و|ب|ل|ف)/, '');
      const prev2 = hits[k].start > 1 ? tokens[hits[k].start - 2] : '';
      if (OLD_PRICE_HINTS.has(prev) || OLD_PRICE_HINTS.has(prevStripped) || (prev === 'من' && OLD_PRICE_HINTS.has(prev2))) {
        if (!fields.oldPrice) fields.oldPrice = String(hits[k].value);
        claimed.add(k);
      }
    }

    // 2ب. الخصم: «خصم عشرين» أو «خصم 20»
    for (let k = 0; k < hits.length; k++) {
      if (claimed.has(k)) continue;
      if (prevToken(hits[k]) === 'خصم' || prevToken(hits[k]) === 'خصما') {
        if (!fields.discount) fields.discount = String(hits[k].value);
        claimed.add(k);
      }
    }

    // 2ج. الكمية: «الكمية ٥٠ قطعة» أو «متوفر ٣٠ قطعة»
    for (let k = 0; k < hits.length; k++) {
      if (claimed.has(k)) continue;
      if (QUANTITY_PREV_HINTS.has(prevToken(hits[k])) || QUANTITY_NEXT_HINTS.has(nextToken(hits[k]))) {
        if (!fields.quantity) fields.quantity = String(hits[k].value);
        claimed.add(k);
      }
    }

    // 2د. العمر: «من ثلاث إلى ست سنوات» أو «عمر خمس سنوات»
    for (let k = 0; k + 1 < hits.length; k++) {
      if (claimed.has(k) || claimed.has(k + 1)) continue;
      const between = tokens.slice(hits[k].end + 1, hits[k + 1].start);
      const after = nextToken(hits[k + 1]);
      const joinerOk = between.length > 0 && between.length <= 2 && between.every(t => AGE_JOINERS.has(t));
      if (joinerOk && AGE_WORDS.has(after)) {
        fields.ageFrom = String(hits[k].value);
        fields.ageTo = String(hits[k + 1].value);
        claimed.add(k);
        claimed.add(k + 1);
        break;
      }
    }
    if (!fields.ageFrom) {
      for (let k = 0; k < hits.length; k++) {
        if (claimed.has(k)) continue;
        const prev = prevToken(hits[k]);
        const after = nextToken(hits[k]);
        if (prev === 'عمر' || AGE_WORDS.has(after)) {
          fields.ageFrom = String(hits[k].value);
          fields.ageTo = String(hits[k].value);
          claimed.add(k);
          break;
        }
      }
    }

    // 2هـ. المقاسات: بعد «مقاس» أو «مقاسات» (ومع «ال» التعريف)
    const sizeAnchors: number[] = [];
    tokens.forEach((token, idx) => {
      if (sizeAnchorWord(token)) sizeAnchors.push(idx);
    });
    for (const anchor of sizeAnchors) {
      for (let k = 0; k < hits.length; k++) {
        if (claimed.has(k)) continue;
        if (hits[k].start > anchor && hits[k].start <= anchor + 12 && hits[k].value >= 10 && hits[k].value <= 70) {
          fields.sizes.push(String(hits[k].value));
          claimed.add(k);
        }
      }
      // مقاسات بالأحرف: S/M/L/XL من النص الأصلي
      for (let t = anchor + 1; t <= Math.min(anchor + 8, originalTokens.length - 1); t++) {
        const raw = originalTokens[t].replace(/[،,.]/g, '');
        if (SIZE_LETTERS.test(raw)) fields.sizes.push(raw.toUpperCase());
      }
      // مقاسات مدموجة بشرطة: «24-26-28»
      for (let t = anchor + 1; t <= Math.min(anchor + 4, tokens.length - 1); t++) {
        const dashed = tokens[t].match(/^([0-9]{2})(-[0-9]{2})+$/);
        if (dashed) tokens[t].split('-').forEach(part => fields.sizes.push(part));
      }
      // مقاسات بالأسماء: «متوسط وصغير وكبير»
      for (let t = anchor + 1; t <= Math.min(anchor + 8, tokens.length - 1); t++) {
        const named = namedSizeWord(tokens[t]);
        if (named) fields.sizes.push(named);
      }
    }
    fields.sizes = Array.from(new Set(fields.sizes)).slice(0, 8);

    // 2و. السعر: أول مقطع غير مصنّف فيه ألف أو قيمة كبيرة
    for (let k = 0; k < hits.length; k++) {
      if (claimed.has(k)) continue;
      const next = nextToken(hits[k]);
      if (hits[k].scaled || hits[k].value >= 1000 || next === 'ريال') {
        fields.price = String(hits[k].value);
        claimed.add(k);
        break;
      }
    }
    if (!fields.price) {
      for (let k = 0; k < hits.length; k++) {
        if (claimed.has(k)) continue;
        if (hits[k].value >= 100) {
          fields.price = String(hits[k].value);
          claimed.add(k);
          break;
        }
      }
    }

    // 3. الألوان بالترتيب وبلا تكرار
    const seenColors = new Set<string>();
    for (const token of tokens) {
      const color = colorWord(token);
      if (color && !seenColors.has(color)) {
        seenColors.add(color);
        fields.colors.push(color);
      }
    }
    fields.colors = fields.colors.slice(0, 8);

    // 4. الحملة
    const normalized = tokens.join(' ');
    for (const pattern of CAMPAIGN_PATTERNS) {
      if (pattern.match.test(normalized)) {
        fields.campaign = pattern.label;
        break;
      }
    }

    // 5. اسم القطعة: الكلمة النوعية أولاً (طقم، فستان…)، و«قطعة» العامة احتياطياً
    let garmentIndex = -1;
    for (let t = 0; t < tokens.length; t++) {
      if (GARMENT_WORDS.has(tokens[t]) && tokens[t] !== 'قطعه') { garmentIndex = t; break; }
    }
    if (garmentIndex < 0) {
      for (let t = 0; t < tokens.length; t++) {
        if (GARMENT_WORDS.has(tokens[t])) { garmentIndex = t; break; }
      }
    }
    for (let t = garmentIndex; t >= 0 && t < tokens.length; t++) {
      if (t !== garmentIndex) break;
      if (!GARMENT_WORDS.has(tokens[t])) break;
      const parts: string[] = [];
      for (let u = t; u < Math.min(t + 4, tokens.length); u++) {
        const normalizedToken = tokens[u];
        if (u > t) {
          if (FIELD_STOP_WORDS.has(normalizedToken)) break;
          if (numberWord(normalizedToken) || digitValue(normalizedToken) !== null) break;
          if (colorWord(normalizedToken)) break;
        }
        const original = originalTokens[u] ?? normalizedToken;
        if (fields.productCode && original.toUpperCase().replace(/[\s-]+/g, '') === fields.productCode) continue;
        parts.push(original);
      }
      fields.productName = parts.join(' ').replace(/[،,]+$/, '');
      break;
    }
    if (!fields.productName && fields.productCode) fields.productName = `قطعة ${fields.productCode}`;
  } catch {
    // التحليل دفاعي: أي خلل يعيد الحقول الفارغة بدل كسر الشاشة.
    return { ...EMPTY_VOICE_FIELDS, colors: [], sizes: [] };
  }

  return fields;
}
