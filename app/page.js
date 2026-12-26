'use client';
import { useEffect, useRef, useState } from 'react';
import { api, Login, useFresh, useLang, useSession } from '@/lib/ui';
import { guide, watchCard } from '@/lib/card';
import { CARD, cameras, nextCamera, openCamera } from '@/lib/camera';
import { watchFace } from '@/lib/face';
import { canListen, hush, listen, say } from '@/lib/voice';
import * as parse from '@/lib/parse';

export default function Gate() {
  const lang = useLang(), s = useSession('gate');
  const { t, e, Toggle } = lang;
  const [view, setView] = useState('home'); // home | in | out | waiting | approved | denied | expired | bye
  const [visit, setVisit] = useState(null), [slip, setSlip] = useState(null);
  const [shot, setShot] = useState(null), used = useRef(false);
  const [pass, setPass] = useState(null);
  const home = () => { used.current = true; setPass(null); setView('home'); setVisit(null); setShot(null); };
  // The answer is also spoken.
  useEffect(() => {
    if (view === 'approved') say(t('sayGranted'), lang.lang);
    if (view === 'denied' || view === 'noflat') say(t('sayDenied'), lang.lang);
    if (view === 'expired') say(t('expiredT'), lang.lang);
  }, [view]);
  // Opened from the admin page: go straight to a new visitor.
  useEffect(() => { if (new URLSearchParams(location.search).get('new')) { setView('in'); history.replaceState(null, '', '/'); } }, []);

  useEffect(() => {
    if (view !== 'waiting' || !visit) return;
    const id = setInterval(async () => {
      try { const { status } = await api(`/api/visits/${visit}`); if (status !== 'pending') setView(status === 'cancelled' ? 'home' : status); }
      catch (x) { if (x.message === 'login') s.expired(); }
    }, 2000);
    return () => clearInterval(id);
  }, [view, visit]);

  // Return to the start screen for the next visitor.
  useEffect(() => {
    if (!['approved', 'denied', 'noflat', 'expired', 'bye'].includes(view)) return;
    const id = setTimeout(home, view === 'bye' ? 5000 : 8000);
    return () => clearTimeout(id);
  }, [view]);

  // Whether an ID card is needed, checked again before each visitor.
  const [idCard, setIdCard] = useState('must'), [voice, setVoice] = useState('on');
  useEffect(() => { if (s.me && view === 'home') api('/api/gate').then((r) => { setIdCard(r.idCard); setVoice(r.voice); }, () => {}); }, [s.me, view]);

  useFresh(view === 'home');

  if (s.me === undefined) return null;
  if (!s.me) return <Login role="gate" onDone={s.refresh} lang={lang} />;
  const cancel = () => { api(`/api/visits/${visit}`, 'PATCH', { decision: 'cancelled' }).catch(() => {}); home(); };
  const result = (tone, title, sub) => <main className={`full ${tone}`} role="status"><h1>{t(title)}</h1><p>{t(sub)}</p><button onClick={home}>{t('done')}</button></main>;

  if (view === 'approved') return <main className="full go" role="status"><h1>{t('approvedT')}</h1><p className="slip"><b>{slip?.line}</b></p>{!slip?.resident && <p>{t('approvedS')}</p>}<button onClick={home}>{t('done')}</button></main>;
  if (view === 'denied') return result('stop', 'deniedT', 'callS');
  if (view === 'noflat') return result('stop', 'deniedT', 'noFlatS');
  if (view === 'pass') return <main className="narrow"><div className="bar"><button className="link" onClick={home}>{t('back')}</button>{Toggle}</div>
    <PassForm t={t} e={e} lang={lang.lang} onIdle={home} onPass={(p) => { setPass(p); setView('in'); }} /></main>;
  if (view === 'hello') return <Hello t={t} lang={lang.lang} photo={shot} go={setView} home={home} />;
  if (view === 'expired') return result('stop', 'expiredT', 'callS');
  if (view === 'bye') return <main className="full go" role="status"><h1>{t('bye')}</h1><p className="slip"><b>{slip?.name}</b></p><button onClick={home}>{t('done')}</button></main>;
  if (view === 'resident' || view === 'residentOut') return <main className="narrow"><div className="bar"><button className="link" onClick={home}>{t('back')}</button>{Toggle}</div>
    <Resident t={t} e={e} lang={lang.lang} way={view === 'resident' ? 'in' : 'out'} photo={shot} onIdle={home} onNoFlat={() => setView('noflat')} onDone={(x) => { setSlip({ resident: true, line: `${t("flat")} ${x.flat}`, name: `${t("flat")} ${x.flat}` }); setView(view === 'resident' ? 'approved' : 'bye'); }} /></main>;
  if (view === 'waiting') return <main className="full wait" role="status"><h1>{t('waiting')}</h1><p>{t('waitSub')}</p><div className="pulse" /><button onClick={cancel}>{t('cancel')}</button></main>;
  if (view === 'home') return <main className="gate home">
    <div className="bar"><b className="brand">Gateway</b>{Toggle}</div>
    <Standby t={t} lang={lang.lang} fresh={used.current} onFace={(p) => { setShot(p); setView('hello'); }} />
    <Ways t={t} go={setView} /></main>;
  return <main className="narrow">
    <div className="bar"><button className="link" onClick={home}>{t('back')}</button>{Toggle}</div>
    {view === 'in' ? <InForm t={t} e={e} lang={lang.lang} first={shot} pass={pass} voice={voice} idCard={idCard} onIdle={home} onNoFlat={() => setView('noflat')} onSent={(r) => { setVisit(r.id); setSlip(r); setView(r.status === 'pending' ? 'waiting' : r.status); }} /> : <OutForm t={t} e={e} lang={lang.lang} onOwner={() => setView('residentOut')} onDone={(r) => { setSlip(r); setView('bye'); }} />}
  </main>;
}

// Step 1: photo of the face. Step 'id': photo of the ID card. Step 2: the visitor's details, asked aloud and filled in by voice or by hand.
function Ways({ t, go }) {
  return <div className="doors"><button className="door come" onClick={() => go('in')}><b>{t('coming')}</b></button><button className="door own" onClick={() => go('pass')}><b>{t('havePass')}</b></button><button className="door own" onClick={() => go('resident')}><b>{t('iOwner')}</b></button><button className="door leave" onClick={() => go('out')}><b>{t('leaving')}</b></button></div>;
}

// A resident only says the flat number. The PIN is asked for only when the admin requires approval.
function Resident({ t, e, lang, way, photo, onDone, onIdle, onNoFlat }) {
  const [flats, setFlats] = useState(null), [on, setOn] = useState(false), [heard, setHeard] = useState(''), [error, setError] = useState(''), [need, setNeed] = useState(null), [pin, setPin] = useState('');
  const ctl = useRef(null);
  const quiet = () => { ctl.current?.abort(); hush(); setOn(false); };
  const pass = async (flat, code) => {
    quiet(); setError('');
    try { onDone(await api('/api/visits/resident', 'POST', { flatId: flat.id, way, photo, pin: code })); }
    catch (x) { setPin(''); if (x.message === 'pin') { setNeed(flat); say(t('enterPin'), lang); } else setError(e(x.message)); }
  };
  useEffect(() => { api('/api/flats').then(setFlats, (x) => setError(e(x.message))); const id = setTimeout(onIdle, 60000); return () => { clearTimeout(id); quiet(); }; }, []);
  useEffect(() => {
    if (!flats) return;
    const c = (ctl.current = new AbortController());
    (async () => {
      let ask = t('askFlat'), wrong = 0;
      for (let i = 0; i < 5; i++) {
        setOn(false); await say(ask, lang);
        if (c.signal.aborted || !canListen()) return;
        setOn(true);
        const said = await listen(lang, c.signal, { enough: (g) => parse.room(g, flats), onHeard: setHeard });
        if (c.signal.aborted) return;
        const flat = said.map((g) => parse.room(g, flats)).find(Boolean);
        if (flat) return pass(flat);
        const n = said.length ? parse.digits(said[0]) : '';
        if (n.length >= 2) { if (++wrong === 3) return onNoFlat(); ask = `${t('noSuch')} ${[...n].join(' ')}. ${t('askFlat')}`; } else ask = `${t('sayAgain')} ${t('askFlat')}`;
      }
    })().catch(() => setOn(false));
    return () => c.abort();
  }, [flats]);
  const press = (k) => { const n = k === 'del' ? pin.slice(0, -1) : (pin + k).slice(0, 6); setPin(n); setError(''); };
  if (need) return <section className="step out"><h1>{t('flat')} {need.number}</h1><p>{t('enterPin')}</p><div className="dots">{'●'.repeat(pin.length) || '–'}</div><p className="error" role="alert">{error}</p><Keys t={t} press={press} /><button className="primary" disabled={pin.length < 4} onClick={() => pass(need, pin)}>{t('done')}</button></section>;
  return <section className="step"><h1>{t('askFlat')}</h1>
    <p className="note" role="status">{on ? t('listening') : ''}{heard && ` ${t('heard')}: ${heard}`}</p><p className="error" role="alert">{error}</p>
    <div className="flats">{(flats ?? []).map((f) => <button key={f.id} className="pick" onClick={() => pass(f)}>{f.number}</button>)}</div></section>;
}

function Keys({ t, press }) {
  return <div className="keys">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k, i) => k ? <button key={k} type="button" onClick={() => press(k)}>{k === 'del' ? t('erase') : k}</button> : <span key={i} />)}</div>;
}

// Always watching at the gate: starts by itself when someone stands in front of the camera.
function Standby({ t, fresh, onFace }) {
  const video = useRef(null), [state, setState] = useState('starting'), [turn, setTurn] = useState(0), [hint, setHint] = useState('ready'), [many, setMany] = useState(false), [silent, setSilent] = useState(false);
  // Browsers allow sound only after the page was touched once. The camera works without that.
  useEffect(() => {
    if (navigator.userActivation?.hasBeenActive ?? true) return;
    setSilent(true);
    const ok = () => setSilent(false);
    addEventListener('pointerup', ok, { once: true });
    return () => removeEventListener('pointerup', ok);
  }, []);
  useEffect(() => {
    let stream, lock, gone = false;
    setState('starting');
    (async () => {
      try {
        stream = await openCamera();
        if (gone) return stream.getTracks().forEach((x) => x.stop());
        video.current.srcObject = stream;
        // Unplugged, or taken by the system: start again.
        stream.getVideoTracks()[0].onended = () => { if (!gone) setTimeout(() => setTurn((n) => n + 1), 2000); };
        setMany((await cameras()).length > 1);
        lock = await navigator.wakeLock?.request('screen').catch(() => null);
        if (gone) lock?.release();
      } catch (x) { if (!gone) setState(x?.name === 'NotAllowedError' ? 'denied' : x?.name === 'TimeoutError' ? 'stuck' : 'none'); }
    })();
    return () => { gone = true; stream?.getTracks().forEach((x) => x.stop()); lock?.release(); };
  }, [turn]);
  useEffect(() => {
    if (state !== 'on') return;
    const v = video.current;
    return watchFace(v, setHint, () => onFace(toJpeg(v, v.videoWidth, v.videoHeight)), fresh);
  }, [state]);
  const swap = async () => { await nextCamera(video.current?.srcObject); setTurn(turn + 1); };
  if (['denied', 'none', 'stuck'].includes(state)) return <div className="standby"><p role="status">{t(state === 'denied' ? 'camDenied' : state === 'stuck' ? 'camStuck' : 'camBusy')}</p><button className="primary" onClick={() => setTurn(turn + 1)}>{t('camRetry')}</button>{many && <button onClick={swap}>{t('camSwap')}</button>}</div>;
  return <div className="standby"><div className={`view ${hint}`}><video ref={video} autoPlay playsInline muted onLoadedData={() => setState('on')} /></div>
    <p role="status">{t(state !== 'on' ? 'camWait' : ['ready', 'look', 'manual'].includes(hint) ? 'standHere' : `h_${hint}`)}</p>
    {(many || silent) && <div className="acts">{silent && <button>{t('soundOn')}</button>}{many && <button onClick={swap}>{t('camSwap')}</button>}</div>}</div>;
}

// Asks whether the person is coming in or going out.
function Hello({ t, lang, photo, go, home }) {
  const [on, setOn] = useState(false), [heard, setHeard] = useState('');
  useEffect(() => {
    const c = new AbortController();
    const idle = setTimeout(home, 30000);
    (async () => {
      for (let i = 0; i < 2; i++) {
        setOn(false); await say(t('askWay'), lang);
        if (c.signal.aborted) return;
        if (!canListen()) return;
        setOn(true);
        const said = await listen(lang, c.signal, { enough: parse.direction, onHeard: setHeard });
        if (c.signal.aborted) return;
        const way = said.map(parse.direction).find(Boolean);
        if (way) return go(way);
        // Something was said, but not which way: most people are arriving.
        if (said.length && i) return go('in');
      }
      home();
    })().catch(() => setOn(false));
    return () => { clearTimeout(idle); c.abort(); hush(); };
  }, []);
  return <main className="gate hello"><div className="thumb"><img src={photo} alt="" /><div><h1>{t('welcome')}</h1><p role="status">{on ? t('listening') : t('askWay')}{heard && <small>{t('heard')}: {heard}</small>}</p></div></div>
    <Ways t={t} go={go} /></main>;
}

function InForm({ t, e, lang, first, pass, voice, idCard, onSent, onIdle, onNoFlat }) {
  const [flats, setFlats] = useState(null), [photo, setPhoto] = useState(first), [card, setCard] = useState(null);
  const after = idCard === 'off' ? 2 : 'id', [step, setStep] = useState(first ? after : 1);
  const [v, setV] = useState({ flatId: pass ? String(pass.flatId) : '', name: pass?.name ?? '', phone: '', purpose: pass ? 'guest' : '', reason: '' });
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [asking, setAsking] = useState(null), [heard, setHeard] = useState(''), [note, setNote] = useState('');
  const audio = useRef(undefined), failed = useRef(false);
  const run = useRef(null), [left, setLeft] = useState(0);
  const now = useRef(v); now.current = v;
  const put = (x) => setV((old) => ({ ...old, ...x }));
  const quiet = () => { run.current?.abort(); run.current = null; hush(); setAsking(null); setLeft(0); };
  const edited = useRef(false), timer = useRef(null);
  const byHand = (x) => { if (run.current) quiet(); edited.current = 'purpose' in x || 'flatId' in x ? 1 : 3; put(x); };
  // Filled in by hand: once everything is there, save after a pause (1 second after a tap, 3 after typing). More typing starts the pause again.
  const wait = () => { clearInterval(timer.current); timer.current = null; setLeft(0); };
  useEffect(() => {
    const done = v.flatId && /\p{L}{2}/u.test(v.name) && parse.phone(v.phone) && v.purpose && (v.purpose !== 'other' || v.reason.trim().length > 2);
    if (step !== 2 || !edited.current || run.current || busy || !done) return;
    let n = edited.current; setLeft(n);
    timer.current = setInterval(() => { n -= 1; setLeft(n); if (n <= 0) { wait(); form.current?.requestSubmit(); } }, 1000);
    return wait;
  }, [v, step]);

  useEffect(() => { api('/api/flats').then(setFlats, (x) => setError(e(x.message))); return () => { run.current?.abort(); hush(); }; }, []);
  useEffect(() => { if (step === 2 && flats && !failed.current) talk(); }, [step, !!flats]);
  // Nobody answering or typing: make room for the next visitor.
  useEffect(() => { const id = setTimeout(onIdle, 90000); return () => clearTimeout(id); }, [v, heard, step]);

  // Asks each question aloud, listens, fills the box, then reads everything back.
  async function talk() {
    quiet(); setNote('');
    if (!canListen()) { setNote(t('noVoice')); say(t('sayType'), lang); return; }
    const ctl = (run.current = new AbortController()), off = () => ctl.signal.aborted;
    // Every answer is required: the same question comes again until it is understood.
    const ask = async (field, question, read) => {
      let part = '', again = false, wrong = 0;
      for (let i = 0; i < 6; i++) {
        setAsking({ field, on: false });
        await say(again ? `${t('sayAgain')} ${question}` : question, lang);
        if (off()) return;
        setAsking({ field, on: true }); setHeard('');
        const guesses = await listen(lang, ctl.signal, { enough: field === 'room' || field === 'phone' ? read : null, onHeard: setHeard, quiet: field === 'phone' ? 3000 : 1500 });
        if (off()) return;
        for (const g of guesses) { const r = read(g); if (r) return r; }
        // A room number that does not exist here: say so, and refuse after the third time.
        const said = field === 'room' && guesses.length ? parse.digits(guesses[0]) : '';
        if (said.length >= 2) {
          if (++wrong === 3) { quiet(); onNoFlat(); return; }
          question = `${t('noSuch')} ${[...said].join(' ')}. ${t('askRoom')}`; again = false; continue;
        }
        // A phone number said in parts: keep the digits so far and ask for the rest.
        if (field === 'phone' && guesses.length) {
          const more = parse.digits(guesses[0]), whole = read(part + more);
          if (whole) return whole;
          part = more && (part + more).length < 10 ? part + more : '';
          if (part) { put({ phone: part }); question = t('goOn'); again = false; continue; }
          put({ phone: '' }); question = t('askPhone');
        }
        again = true;
      }
      // Still nothing: stop here and let the visitor type this one.
      quiet(); setNote(t('typeThis'));
      form.current?.querySelector(`[data-f=${field}] :is(input, select)`)?.focus();
      say(t('typeThis'), lang);
    };
    try {
      const old = now.current;
      // Answers already given are kept.
      const room = flats.find((f) => String(f.id) === old.flatId) ?? await ask('room', t('askRoom'), (g) => parse.room(g, flats));
      if (!room || off()) return; put({ flatId: String(room.id) });
      const name = old.name.trim() || await ask('name', t('askName'), parse.name);
      if (!name || off()) return; put({ name });
      const phone = parse.phone(old.phone) || await ask('phone', t('askPhone'), parse.phone);
      if (!phone || off()) return; put({ phone });
      const why = old.purpose && (old.purpose !== 'other' || old.reason.trim()) ? { purpose: old.purpose, reason: old.reason } : await ask('purpose', t('askWhy'), parse.purpose);
      if (!why || off()) return; put(why);
      setAsking(null);
      // The details are on the screen; saved at once after a short thank you, unless the visitor touches the screen.
      setLeft(1);
      await say(`${t('thanks')}, ${name}.`, lang);
      if (off()) return;
      run.current = null; setLeft(0);
      form.current?.requestSubmit();
    } catch { if (!off()) { quiet(); setNote(t('micBlocked')); } }
  }

  const form = useRef(null);
  const submit = async (ev) => {
    ev.preventDefault(); if (busy) return; quiet(); wait(); setError('');
    // Last of all, a few seconds of the visitor's own voice. Then it saves.
    if (voice === 'on' && audio.current === undefined) return setStep('voice');
    save();
  };
  const save = async () => {
    setBusy(true);
    try { const r = await api('/api/visits', 'POST', { flatId: v.flatId, name: v.name, phone: v.phone, purpose: v.purpose === 'other' ? v.reason : v.purpose, photo, idPhoto: card, pass: pass?.code, audio: audio.current }); onSent({ ...r, line: `${v.name.trim()}, ${t('flat')} ${flats.find((f) => String(f.id) === v.flatId)?.number}` }); } catch (x) { failed.current = true; setError(e(x.message)); setBusy(false); setStep(2); }
  };
  if (step === 'voice') return <section className="step"><Steps t={t} at={3} id={idCard !== 'off'} />
    <VoiceNote t={t} lang={lang} onDone={(a) => { audio.current = a; save(); }} />
  </section>;
  if (step === 1) return <section className="step"><Steps t={t} at={1} id={idCard !== 'off'} />
    <h1>{t('photoFirst')}</h1>
    <Camera t={t} lang={lang} onPhoto={(p) => { setPhoto(p); setStep(card ? 2 : after); }} onSkip={() => setStep(card ? 2 : after)} />
    <p className="error" role="alert">{error}</p>
  </section>;
  if (step === 'id') return <section className="step"><Steps t={t} at={2} id />
    <h1>{t('idT')}</h1><p className="note">{t('idTip')}</p>
    <CardCamera t={t} lang={lang} onPhoto={(p) => { setCard(p); setStep(2); }} />
  </section>;
  const lit = (f) => (asking?.field === f ? 'asking' : undefined);
  return <form ref={form} onSubmit={submit} onPointerDown={() => { if (timer.current) wait(); else if (run.current && !asking) quiet(); }} autoComplete="off">
    <Steps t={t} at={3} id={idCard !== 'off'} />
    <h1>{t('details')}</h1>
    {pass && <p className="passline">{t('passFor')}: {pass.name}, {t('flat')} {pass.flat}</p>}
    <p className="note"><em>*</em> {t('allRequired')}</p>
    {(photo || card) && <div className="shots">
      {photo && <figure><img src={photo} alt={t('yourFace')} /><button type="button" onClick={() => { quiet(); setPhoto(null); setStep(1); }}>{t('retake')}</button></figure>}
      {card && <figure><img src={card} alt={t('idCard')} /><button type="button" onClick={() => { quiet(); setCard(null); setStep('id'); }}>{t('retakeId')}</button></figure>}</div>}
    {asking ? <div className="mic" role="status"><div><b>{t(asking.on ? 'listening' : 'speaking')}</b>{heard && <small>{t('heard')}: {heard}</small>}</div><button type="button" onClick={quiet}>{t('typeInstead')}</button></div>
      : <><p className="note" role="status">{note}</p>{canListen() && <button type="button" onClick={talk}>{t('voiceStart')}</button>}</>}
    <label data-f="room" className={lit('room')}><span>{t('room')} <em>*</em></span><select name="flatId" required disabled={!!pass} value={v.flatId} onChange={(ev) => byHand({ flatId: ev.target.value })}><option value="" disabled>{t('pick')}</option>{(flats ?? []).map((f) => <option key={f.id} value={f.id}>{f.number}</option>)}</select></label>
    <label data-f="name" className={lit('name')}><span>{t('name')} <em>*</em></span><input name="name" required maxLength={80} value={v.name} onChange={(ev) => byHand({ name: ev.target.value })} /></label>
    <label data-f="phone" className={lit('phone')}><span>{t('phone')} <em>*</em></span><input name="phone" type="tel" inputMode="numeric" required value={v.phone} onChange={(ev) => byHand({ phone: ev.target.value })} /></label>
    <fieldset data-f="purpose" className={lit('purpose')}><legend>{t('purpose')} <em>*</em></legend>{['guest', 'delivery', 'service', 'other'].map((p) => <label key={p} className="chip"><input type="radio" name="kind" required value={p} checked={v.purpose === p} onChange={() => byHand({ purpose: p })} /><span>{t(p)}</span></label>)}</fieldset>
    {v.purpose === 'other' && <label><span>{t('reason')} <em>*</em></span><input name="reason" required maxLength={60} value={v.reason} onChange={(ev) => byHand({ reason: ev.target.value })} /></label>}
    {left > 0 && <p className="hint" role="status">{t('saving')}</p>}
    <p className="error" role="alert">{error}</p>
    <button className="primary" disabled={busy}>{t('send')}</button>
  </form>;
}

function Steps({ t, at, id }) {
  return <ol className="steps">{[1, 2, 3].filter((n) => id || n !== 2).map((n, i) => <li key={n} className={n < at ? 'was' : n === at ? 'now' : ''} aria-current={n === at ? 'step' : undefined}><i>{i + 1}</i>{t(`s_${n}`)}</li>)}</ol>;
}

// A guest who got a code from the resident says or taps its 6 digits.
function PassForm({ t, e, lang, onPass, onIdle }) {
  const [d, setD] = useState(''), [error, setError] = useState(''), [on, setOn] = useState(false);
  const ctl = useRef(null), busy = useRef(false), latest = useRef(null);
  const quiet = () => { ctl.current?.abort(); hush(); setOn(false); };
  const send = async (code) => {
    if (busy.current) return;
    busy.current = true; quiet(); setD(code); setError('');
    try { onPass(await api('/api/passes/check', 'POST', { code })); } catch (x) { setD(''); setError(e(x.message)); say(e(x.message), lang); }
    busy.current = false;
  };
  const press = (k) => {
    if (busy.current) return;
    quiet(); setError('');
    const next = k === 'del' ? d.slice(0, -1) : (d + k).slice(0, 6);
    setD(next); if (next.length === 6) send(next);
  };
  latest.current = press;
  useEffect(() => { const id = setTimeout(onIdle, 60000); return () => clearTimeout(id); }, [d, error]);
  useEffect(() => {
    const c = (ctl.current = new AbortController());
    const key = (ev) => { if (/^\d$/.test(ev.key)) latest.current(ev.key); else if (ev.key === 'Backspace') latest.current('del'); };
    addEventListener('keydown', key);
    const six = (g) => { const x = parse.digits(g); return x.length === 6 ? x : null; };
    (async () => {
      await say(t('askPass'), lang);
      for (let i = 0; i < 2 && canListen() && !c.signal.aborted; i++) {
        setOn(true);
        const heard = await listen(lang, c.signal, { enough: six, onHeard: (x) => setD(parse.digits(x).slice(0, 6)), quiet: 3000 });
        if (c.signal.aborted) return;
        setOn(false);
        const hit = heard.map(six).find(Boolean);
        if (hit) return send(hit);
        setD('');
      }
    })().catch(() => setOn(false));
    return () => { removeEventListener('keydown', key); c.abort(); hush(); };
  }, []);
  return <section className="step out"><h1>{t('passT')}</h1>
    <div className="code4 six" aria-live="polite">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i}>{d[i] ?? ''}</span>)}</div>
    <p className="error" role="alert">{error}</p><Keys t={t} press={press} /><p className="note" role="status">{on ? t('listening') : ''}</p></section>;
}

// Leaving: say or tap the last 4 digits of the phone number. No button to press.
function OutForm({ t, e, lang, onOwner, onDone }) {
  const [d, setD] = useState(''), [error, setError] = useState(''), [choose, setChoose] = useState(null), [on, setOn] = useState(false);
  const ctl = useRef(null), busy = useRef(false);
  const quiet = () => { ctl.current?.abort(); ctl.current = null; hush(); setOn(false); };
  const send = async (last4, id) => {
    if (busy.current) return;
    busy.current = true; quiet(); setError('');
    try {
      const r = await api('/api/visits/exit', 'POST', { last4, id });
      if (r.choose) { setD(last4); setChoose(r.choose); } else { say(`${t('bye')}, ${r.name}.`, lang); onDone(r); }
    } catch (x) { setD(''); setError(e(x.message)); }
    busy.current = false;
  };
  const press = (k) => {
    if (busy.current) return;
    quiet(); setError('');
    const next = k === 'del' ? d.slice(0, -1) : (d + k).slice(0, 4);
    setD(next);
    if (next.length === 4) send(next);
  };
  useEffect(() => {
    const c = (ctl.current = new AbortController());
    const key = (ev) => { if (/^\d$/.test(ev.key)) latest.current(ev.key); else if (ev.key === 'Backspace') latest.current('del'); };
    addEventListener('keydown', key);
    (async () => {
      await say(t('askLast4'), lang);
      const four = (g) => { const x = parse.digits(g); return x.length === 4 || x.length === 10 ? x.slice(-4) : null; };
      for (let i = 0; i < 2 && canListen() && !c.signal.aborted; i++) {
        setOn(true);
        const heard = await listen(lang, c.signal, { enough: four, onHeard: (x) => setD(parse.digits(x).slice(-4)) });
        if (c.signal.aborted) return;
        if (heard.some((g) => parse.direction(g) === 'resident')) return onOwner();
        const hit = heard.map(four).find(Boolean);
        setOn(false);
        if (hit) { setD(hit); return send(hit); }
        setD('');
      }
    })().catch(() => setOn(false));
    return () => { removeEventListener('keydown', key); c.abort(); hush(); };
  }, []);
  const latest = useRef(press); latest.current = press;
  if (choose) return <section className="step"><h1>{t('whoAreYou')}</h1>{choose.map((x) => <button key={x.id} className="pick" onClick={() => send(d, x.id)}>{x.name}</button>)}</section>;
  return <section className="step out">
    <h1>{t('last4')}</h1>
    <div className="code4" aria-live="polite">{[0, 1, 2, 3].map((i) => <span key={i}>{d[i] ?? ''}</span>)}</div>
    <p className="error" role="alert">{error}</p>
    <Keys t={t} press={press} />
    <p className="note" role="status">{on ? t('listening') : ''}</p>
    <button onClick={onOwner}>{t('iOwner')}</button>
  </section>;
}

// The part of the picture inside the guide box, large enough to read. A photo file is kept whole.
function cardJpeg(src, w, h, whole) {
  const g = whole ? { x: 0, y: 0, w, h } : guide(w, h), k = Math.min(1, 1280 / Math.max(g.w, g.h));
  const c = document.createElement('canvas');
  c.width = Math.round(g.w * k); c.height = Math.round(g.h * k);
  c.getContext('2d').drawImage(src, g.x, g.y, g.w, g.h, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}

// The visitor holds the ID card in the box; the photo is taken once it is still and its print is clear.
function CardCamera({ t, lang, onPhoto }) {
  const video = useRef(null), [state, setState] = useState('starting'), [turn, setTurn] = useState(0), [hint, setHint] = useState('show'), [size, setSize] = useState([4, 3]);
  const sent = useRef(false);
  useEffect(() => {
    let stream, gone = false;
    const stop = () => stream?.getTracks().forEach((x) => x.stop());
    setState('starting');
    (async () => {
      try {
        stream = await openCamera(CARD);
        if (gone) return stop();
        video.current.srcObject = stream;
      } catch (x) { if (!gone) setState(x?.name === 'NotAllowedError' ? 'denied' : x?.name === 'TimeoutError' ? 'stuck' : 'none'); }
    })();
    return () => { gone = true; stop(); hush(); };
  }, [turn]);
  const snap = () => { const v = video.current; if (sent.current || !v?.videoWidth) return; sent.current = true; hush(); onPhoto(cardJpeg(v, v.videoWidth, v.videoHeight)); };
  useEffect(() => {
    if (state !== 'on') return;
    say(t('sayId'), lang);
    return watchCard(video.current, setHint, snap);
  }, [state]);
  const fromFile = async (ev) => {
    const file = ev.target.files?.[0]; if (!file) return;
    try { const img = await createImageBitmap(file); onPhoto(cardJpeg(img, img.width, img.height, true)); } catch { setState('none'); }
  };
  if (['denied', 'none', 'stuck'].includes(state)) return <div className="camera">
    <p className="note">{t(state === 'denied' ? 'camDenied' : state === 'stuck' ? 'camStuck' : 'noCam')}</p>
    <button type="button" onClick={() => setTurn(turn + 1)}>{t('camRetry')}</button>
    <label className="button">{t('photoFile')}<input type="file" accept="image/*" capture="environment" onChange={fromFile} /></label>
  </div>;
  const g = guide(...size), pc = (a, b) => `${(100 * a) / b}%`;
  return <div className="camera">
    <div className={`view card ${state === 'on' ? hint : ''}`} style={{ aspectRatio: size.join('/') }}>
      <video ref={video} autoPlay playsInline muted onLoadedData={(ev) => { setSize([ev.target.videoWidth, ev.target.videoHeight]); setState('on'); }} />
      {state === 'on' && <i style={{ left: pc(g.x, size[0]), top: pc(g.y, size[1]), width: pc(g.w, size[0]), height: pc(g.h, size[1]) }} />}</div>
    <p className="hint" role="status">{t(state === 'on' ? `c_${hint}` : 'camWait')}</p>
    <button type="button" className="shoot" disabled={state !== 'on'} onClick={snap}>{t('takeId')}</button></div>;
}

// Records 5 seconds of the visitor's voice, with a bar that moves as they speak.
function VoiceNote({ t, lang, onDone }) {
  const [on, setOn] = useState(false), [level, setLevel] = useState(0);
  useEffect(() => {
    let gone = false, stream, ctx, timer;
    const end = () => { gone = true; clearInterval(timer); stream?.getTracks().forEach((x) => x.stop()); ctx?.close().catch(() => {}); hush(); };
    const finish = (a) => { if (!gone) { end(); onDone(a); } };
    (async () => {
      await say(t('sayVoice'), lang);
      if (gone) return;
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (gone) return end();
      const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((x) => MediaRecorder.isTypeSupported(x));
      const rec = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32000 }), parts = [];
      rec.ondataavailable = (ev) => parts.push(ev.data);
      rec.onerror = () => finish(null);
      rec.onstop = () => {
        const r = new FileReader();
        r.onload = () => finish(r.result); r.onerror = () => finish(null);
        r.readAsDataURL(new Blob(parts, { type }));
      };
      ctx = new AudioContext();
      const look = ctx.createAnalyser(), data = new Uint8Array(look.fftSize = 512);
      ctx.createMediaStreamSource(stream).connect(look);
      timer = setInterval(() => { look.getByteTimeDomainData(data); setLevel(Math.min(1, Math.max(...data.map((x) => Math.abs(x - 128))) / 50)); }, 80);
      rec.start(); setOn(true);
      setTimeout(() => { if (!gone) rec.stop(); }, 5000);
    })().catch(() => finish(null)); // No microphone: the entry is saved without a recording.
    return end;
  }, []);
  return <><h1>{t('voiceT')}</h1><p className="note">{t('voiceTip')}</p>
    <div className={`wave${on ? ' on' : ''}`} aria-hidden="true">{[.35, .6, .85, 1, .8, .95, .7, .5, .3].map((k, i) => <i key={i} style={{ height: `${8 + 92 * k * level}%` }} />)}</div>
    <p className="hint" role="status">{t(on ? 'recording' : 'sayVoice')}</p></>;
}

// Shrinks any picture (camera frame or photo file) to a small JPEG.
function toJpeg(src, w, h) {
  const c = document.createElement('canvas');
  c.width = 480; c.height = Math.round(480 * h / w);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}

// Takes the photo by itself once a whole face is in view and still. The button stays as a fallback.
function Camera({ t, lang, onPhoto, onSkip }) {
  const video = useRef(null), [state, setState] = useState('starting'), [turn, setTurn] = useState(0), [hint, setHint] = useState('look'); // starting | on | denied | none
  const sent = useRef(false);
  useEffect(() => {
    let stream, gone = false;
    const stop = () => stream?.getTracks().forEach((x) => x.stop());
    setState('starting');
    (async () => {
      try {
        stream = await openCamera();
        if (gone) return stop();
        video.current.srcObject = stream;
      } catch (x) { if (!gone) setState(x?.name === 'NotAllowedError' ? 'denied' : x?.name === 'TimeoutError' ? 'stuck' : 'none'); }
    })();
    return () => { gone = true; stop(); };
  }, [turn]);
  const snap = () => { const v = video.current; if (sent.current || !v?.videoWidth) return; sent.current = true; hush(); onPhoto(toJpeg(v, v.videoWidth, v.videoHeight)); };
  useEffect(() => {
    if (state !== 'on') return;
    say(t('sayLook'), lang);
    return watchFace(video.current, setHint, snap);
  }, [state]);
  const fromFile = async (ev) => {
    const file = ev.target.files?.[0]; if (!file) return;
    try { const img = await createImageBitmap(file); onPhoto(toJpeg(img, img.width, img.height)); } catch { setState('none'); }
  };
  if (['denied', 'none', 'stuck'].includes(state)) return <div className="camera">
    <p className="note">{t(state === 'denied' ? 'camDenied' : state === 'stuck' ? 'camStuck' : 'noCam')}</p>
    <button type="button" onClick={() => setTurn(turn + 1)}>{t('camRetry')}</button>
    <label className="button">{t('photoFile')}<input type="file" accept="image/*" capture="user" onChange={fromFile} /></label>
    <button type="button" className="link" onClick={onSkip}>{t('noPhoto')}</button>
  </div>;
  return <div className="camera">
    <div className={`view ${state === 'on' ? hint : ''}`}><video ref={video} autoPlay playsInline muted onLoadedData={() => setState('on')} /></div>
    <p className="hint" role="status">{t(state === 'on' ? `h_${hint}` : 'camWait')}</p>
    <button type="button" className="shoot" disabled={state !== 'on'} onClick={snap}>{t('photo')}</button></div>;
}
