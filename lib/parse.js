// Turns what the browser heard into form values. English and Telugu.
// Includes words the browser often writes for a spoken digit, such as "won" for "one".
const ONES = { zero: 0, oh: 0, o: 0, naught: 0, nought: 0, not: 0, nil: 0, xero: 0, won: 1, wan: 1, ek: 1, tree: 3, free: 3, fore: 4, sex: 6, ate: 8, one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  'సున్నా': 0, 'జీరో': 0, 'ఒకటి': 1, 'వన్': 1, 'రెండు': 2, 'టు': 2, 'మూడు': 3, 'త్రీ': 3, 'నాలుగు': 4, 'ఫోర్': 4, 'ఐదు': 5, 'అయిదు': 5, 'ఫైవ్': 5, 'ఆరు': 6, 'సిక్స్': 6, 'ఏడు': 7, 'సెవెన్': 7, 'ఎనిమిది': 8, 'ఎయిట్': 8, 'తొమ్మిది': 9, 'నైన్': 9 };
const TIMES = { double: 2, 'డబుల్': 2, triple: 3, 'ట్రిపుల్': 3 };
const plain = (s) => s.replace(/[౦-౯]/g, (c) => c.charCodeAt(0) - 0xc66);

export function digits(s) {
  let out = '', times = 1;
  for (const w of plain(s).toLowerCase().split(/[\s,.\-]+/)) {
    if (TIMES[w]) { times = TIMES[w]; continue; }
    const d = /^\+?\d+$/.test(w) ? w.replace('+', '') : ONES[w];
    if (d !== undefined) out += times > 1 ? String(d)[0].repeat(times) + String(d).slice(1) : d;
    times = 1;
  }
  return out;
}
export function phone(s) { const d = digits(s).slice(-10); return /^[6-9]\d{9}$/.test(d) ? d : null; }

export function room(s, flats) {
  if (!flats?.length) return null;
  const key = (x) => plain(String(x)).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const said = key(s.replace(/\b(room|flat|number|no)\b/gi, ' ')), num = digits(s);
  // "one hundred and one", "three hundred two"
  const h = plain(s).toLowerCase().match(/(\w+)\s+hundred(?:\s+and)?\s*(.*)/), rest = h ? digits(h[2]) : '';
  const full = h && digits(h[1]) ? digits(h[1]) + rest.padStart(2, '0') : null;
  return flats.find((f) => key(f.number) === said) ?? (num ? flats.find((f) => key(f.number) === num) : null) ?? (full ? flats.find((f) => key(f.number) === full) : null) ?? null;
}

export function name(s) {
  const n = s.trim().replace(/^(hi|hello)[\s,]+/i, '').replace(/^(my name is|name is|this is|i am|i'm|it's)\s+/i, '').replace(/^నా\s*పేరు\s*/, '').replace(/[.?!]+$/, '').trim();
  return /\p{L}{2}/u.test(n) && !/\d/.test(n) ? n.replace(/(^|\s)[a-z]/g, (c) => c.toUpperCase()).slice(0, 80) : null;
}

const KINDS = [
  ['delivery', /deliver|parcel|courier|package|swiggy|zomato|amazon|flipkart|blinkit|zepto|డెలివరీ|పార్సెల్|పార్సిల్|కొరియర్/i],
  ['service', /repair|service|plumb|electric|carpent|mechanic|clean|\bfix\b|రిపేర్|సర్వీస్|ప్లంబ|ఎలక్ట్రి|క్లీన్/i],
  ['guest', /guest|friend|relative|family|\bvisit\b|గెస్ట్|ఫ్రెండ్|స్నేహిత|చుట్టం|బంధువు/i],
];
export function purpose(s) {
  const text = s.trim().replace(/[.?!]+$/, '');
  if (!text) return null;
  const hit = KINDS.find(([, re]) => re.test(text));
  return hit ? { purpose: hit[0], reason: '' } : { purpose: 'other', reason: text.slice(0, 60) };
}

export function direction(s) {
  if (/\bpass\b|\bcode\b|పాస్|కోడ్/i.test(s)) return 'pass';
  if (/\bowner\b|resident|i live|ఓనర్|యజమాని|ఇక్కడే ఉంటా/i.test(s)) return 'resident';
  if (/లోపల/.test(s)) return 'in';
  if (/\bout(side)?\b|leav|exit|బయట|వెళ్/i.test(s)) return 'out';
  return /\bin(side)?\b|\benter|coming|visit|వచ్చా/i.test(s) ? 'in' : null;
}
