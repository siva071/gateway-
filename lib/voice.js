// Speaking and listening through the browser. Listening uses the browser maker's speech service.
const Rec = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const canListen = () => !!Rec();

// Chrome loads its voices a moment after the page opens.
function voices(synth) {
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((done) => {
    const go = () => done(synth.getVoices());
    synth.addEventListener?.('voiceschanged', go, { once: true });
    setTimeout(go, 800);
  });
}

let turn = 0;
export async function say(text, lang) {
  const synth = globalThis.speechSynthesis;
  if (!synth) return;
  const mine = ++turn;
  synth.cancel();
  const all = await voices(synth);
  if (mine !== turn) return;
  await new Promise((done) => {
    const u = new SpeechSynthesisUtterance(text), tag = lang === 'te' ? 'te-IN' : 'en-IN';
    const norm = (v) => v.lang.replace('_', '-');
    // The clearest voice for the language: natural or Google voices first, Indian accent before others.
    const rank = (v) => (norm(v) === tag ? 4 : 0) + (/natural|neural|online/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0);
    const voice = all.filter((v) => norm(v).startsWith(lang)).sort((x, y) => rank(y) - rank(x))[0];
    if (voice) u.voice = voice;
    u.lang = voice ? voice.lang : tag; u.rate = 0.9; u.volume = 1;
    // Some browsers never report the end, so do not wait for ever.
    const t = setTimeout(done, 2500 + text.length * 120);
    u.onend = u.onerror = () => { clearTimeout(t); done(); };
    synth.speak(u);
  });
  // Lets the speaker go quiet, so the microphone does not pick up our own question.
  await new Promise((r) => setTimeout(r, 300));
}
export const hush = () => { turn++; globalThis.speechSynthesis?.cancel(); };

// Resolves to the list of guesses; [] if nothing was heard; rejects if the microphone cannot be used.
// Listens through short pauses until `enough` accepts what was said, or the speaker stays quiet.
export function listen(lang, signal, { enough, onHeard, quiet = 1500 } = {}) {
  return new Promise((done, fail) => {
    const r = new (Rec())();
    r.lang = lang === 'te' ? 'te-IN' : 'en-IN'; r.maxAlternatives = 5; r.interimResults = true;
    r.continuous = !/Android/i.test(globalThis.navigator?.userAgent ?? ''); // repeats words on Android
    let heard = [], pause;
    const limit = setTimeout(() => r.stop(), 15000);
    const clear = () => { clearTimeout(limit); clearTimeout(pause); };
    r.onresult = (ev) => {
      const parts = [...ev.results];
      const all = parts.map((p) => p[0].transcript).join(' ').trim();
      heard = [all, ...parts.flatMap((p) => [...p].map((x) => x.transcript.trim()))].filter((x, i, l) => x && l.indexOf(x) === i);
      onHeard?.(all);
      clearTimeout(pause);
      pause = setTimeout(() => r.stop(), enough && heard.some(enough) ? 700 : quiet);
    };
    r.onerror = (ev) => { if (['not-allowed', 'service-not-allowed', 'audio-capture', 'network', 'language-not-supported'].includes(ev.error)) { clear(); fail(new Error(ev.error)); } };
    r.onend = () => { clear(); done(heard); };
    signal.addEventListener('abort', () => r.abort());
    r.start();
  });
}
