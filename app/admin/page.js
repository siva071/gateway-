'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, clock, istDay, Login, noteOf, notify, statusOf, stay, time, useFresh, useLang, useSession } from '@/lib/ui';

import Reports from './reports';

const TABS = ['today', 'visitorsTab', 'reports', 'flats', 'settings'];

export default function Admin() {
  const lang = useLang(), s = useSession('admin');
  const { t, e, why, Toggle } = lang;
  const [tab, setTab] = useState('today'), [flats, setFlats] = useState([]), [error, setError] = useState(''), [open, setOpen] = useState(null), [flat, setFlat] = useState('');
  const newest = useRef(null);
  const bad = useCallback((x) => x.message === 'login' ? s.expired() : setError(e(x.message)), [lang.lang]);
  const loadFlats = useCallback(() => api('/api/flats').then(setFlats, bad), [bad]);

  useEffect(() => { if (s.me) loadFlats(); }, [s.me]);
  // Tells the admin about each new visitor, whichever tab is open.
  useEffect(() => {
    if (!s.me) return;
    const go = () => api('/api/visits?as=admin').then(([v]) => {
      if (v && v.purpose !== 'resident' && newest.current !== null && v.id > newest.current) notify(v.name, noteOf(v, v.flat, lang.lang, why));
      newest.current = v?.id ?? 0;
    }, () => {});
    go(); const id = setInterval(go, 5000);
    return () => clearInterval(id);
  }, [s.me, lang.lang]);

  useFresh(false);
  if (s.me === undefined) return null;
  if (!s.me) return <Login role="admin" onDone={s.refresh} lang={lang} />;
  const go = (k) => { setTab(k); setError(''); };
  const openGate = async () => { if (!flats.length) { setTab('flats'); return setError(t('noFlats')); } try { await api('/api/login', 'POST', { role: 'gate' }); location.href = '/?new=1'; } catch (x) { bad(x); } };
  const p = { lang, bad, flats, loadFlats, setOpen, setError };

  return <div className="shell">
    <aside><b className="brand">Gateway</b>
      <nav>{TABS.map((k) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => { setFlat(''); go(k); }}>{t(k)}</button>)}</nav>
      <span className="tail">{Toggle}<button className="link" onClick={s.logout}>{t('logout')}</button></span></aside>
    <main>
      <header><h1>{t(tab)}</h1><button className="primary" onClick={openGate}>{t('addVisitor')}</button></header>
      <p className="error" role="alert">{error}</p>
      {tab === 'today' && <Today {...p} />}
      {tab === 'visitorsTab' && <Visitors key={flat} {...p} flat={flat} />}
      {tab === 'reports' && <Reports {...p} />}
      {tab === 'flats' && <Flats {...p} show={(n) => { setFlat(n); go('visitorsTab'); }} />}
      {tab === 'settings' && <Settings {...p} openGate={openGate} />}
    </main>
    {open && <Record key={open.id} v={open} {...p} close={() => setOpen(null)} />}
  </div>;
}

const Face = ({ v }) => v.has_photo ? <img className="face" src={`/api/visits/${v.id}/photo`} alt="" loading="lazy" /> : <i className="face">{v.name[0]}</i>;
const Tag = ({ v, t }) => <span className={`tag ${statusOf(v)}`}>{t(statusOf(v))}</span>;

// Loads now, again every few seconds, and whenever the address changes.
function useLive(url, bad) {
  const [rows, setRows] = useState(null), [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    const go = () => api(url).then((r) => live && setRows(r), (x) => live && bad(x));
    go(); const id = setInterval(go, 5000);
    return () => { live = false; clearInterval(id); };
  }, [url, n]);
  return [rows, () => setN((x) => x + 1)];
}

function Today({ lang: { t, why }, bad, setOpen }) {
  const [sum] = useLive('/api/summary', bad), [inside, reload] = useLive('/api/visits?as=admin&inside=1', bad), [today] = useLive(`/api/visits?as=admin&from=${istDay()}`, bad);
  const out = async (v) => { try { await api(`/api/visits/${v.id}`, 'PATCH', { decision: 'out' }); reload(); } catch (x) { bad(x); reload(); } };
  if (!sum || !inside || !today) return null;
  const isLong = (v) => Date.now() - new Date(v.in_at) > sum.stay_hours * 36e5, long = inside.filter(isLong);
  return <>
    <dl className="counts"><div className="big"><dt>{t('insideNow')}</dt><dd>{sum.inside}</dd></div><div><dt>{t('cameToday')}</dt><dd>{sum.came}</dd></div><div><dt>{t('leftToday')}</dt><dd>{sum.left_today}</dd></div>{sum.waiting > 0 && <div><dt>{t('waitingNow')}</dt><dd>{sum.waiting}</dd></div>}</dl>
    {long.length > 0 && <p className="warn" role="status"><b>{t('longT')} ({long.length})</b> {long.map((v) => `${v.name}, ${t('flat')} ${v.flat} (${stay(v)})`).join('; ')}</p>}
    <section><h2>{t('insideNow')}</h2>
      {inside.length ? <ul className="people">{inside.map((v) => <li key={v.id}><button className="person" onClick={() => setOpen(v)}><Face v={v} /><span><b>{v.name}</b>{isLong(v) && <span className="tag long">{t('longTag')}</span>}<small>{t('flat')} {v.flat}, {why(v.purpose)}</small><small>{t('in')} {time(v.in_at)} ({stay(v)})</small></span></button><button onClick={() => out(v)}>{t('markLeft')}</button></li>)}</ul> : <p className="note">{t('nobodyInside')}</p>}</section>
    <section><h2>{t('recent')}</h2>
      {today.length ? <ul className="people">{today.map((v) => <li key={v.id}><button className="person" onClick={() => setOpen(v)}><Face v={v} /><span><b>{v.name}</b><small>{t('flat')} {v.flat}, {why(v.purpose)}</small></span></button><span className="when"><Tag v={v} t={t} /><small>{t('in')} {clock(v.in_at)}, {t('out')} {clock(v.out_at)}</small></span></li>)}</ul> : <p className="note">{t('noneToday')}</p>}</section>
  </>;
}

function Visitors({ lang: { t, why }, bad, flats, setOpen, flat }) {
  const [f, setF] = useState({ q: '', from: '', to: '', flat, inside: '' });
  const query = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const [rows] = useLive(`/api/visits?as=admin&${query}`, bad);
  const set = (k) => (ev) => setF({ ...f, [k]: ev.target.type === 'checkbox' ? (ev.target.checked ? '1' : '') : ev.target.value });
  return <>
    <div className="filters">
      <label className="wide-field">{t('search')}<input type="search" value={f.q} onChange={set('q')} /></label>
      <label>{t('from')}<input type="date" value={f.from} onChange={set('from')} /></label><label>{t('to')}<input type="date" value={f.to} onChange={set('to')} /></label>
      <label>{t('flat')}<select value={f.flat} onChange={set('flat')}><option value="">{t('all')}</option>{flats.map((x) => <option key={x.id}>{x.number}</option>)}</select></label>
      <a className="button" href={`/api/visits/export?${query}`}>{t('csv')}</a>
      <label className="check"><input type="checkbox" checked={!!f.inside} onChange={set('inside')} />{t('insideOnly')}</label>
    </div>
    <div className="scroll"><table><thead><tr><th>{t('visitor')}</th><th>{t('flat')}</th><th>{t('purpose')}</th><th>{t('phone')}</th><th>{t('in')}</th><th>{t('out')}</th><th>{t('status')}</th></tr></thead>
      <tbody>{(rows ?? []).map((v) => <tr key={v.id} onClick={() => setOpen(v)}><td><button className="person"><Face v={v} /><b>{v.name}</b></button></td><td>{v.flat}</td><td className="wrap">{why(v.purpose)}</td><td>{v.phone}</td><td>{time(v.in_at)}</td><td>{time(v.out_at)}</td><td><Tag v={v} t={t} /></td></tr>)}</tbody></table>
      {rows && !rows.length && <p className="note">{t(flats.length ? 'none' : 'noFlats')}</p>}</div>
  </>;
}

function Record({ v, lang: { t, why, lang }, bad, setOpen, close }) {
  const box = useRef(null), [past, setPast] = useState([]), [now, setNow] = useState(v);
  useEffect(() => { box.current.showModal(); if (v.phone) api(`/api/visits?as=admin&phone=${v.phone}`).then(setPast, bad); }, []);
  const out = async () => { try { const r = await api(`/api/visits/${v.id}`, 'PATCH', { decision: 'out' }); setNow({ ...now, ...r }); } catch (x) { close(); bad(x); } };
  const block = async () => { try { setNow({ ...now, ...(await api('/api/blocked', 'POST', { phone: now.phone, blocked: !now.blocked })) }); } catch (x) { close(); bad(x); } };
  const rows = [['flat', now.flat], ['residentOf', now.resident], ['purpose', why(now.purpose)], ...(now.phone ? [['phone', <a key="p" href={`tel:+91${now.phone}`}>{now.phone}</a>]] : []), ['asked', time(now.requested_at)], ['in', time(now.in_at)], ['out', now.in_at && !now.out_at ? t('stillIn') : time(now.out_at)], ...(now.by_pass ? [['passFor', t('yes')]] : []), ...(now.purpose === 'resident' ? [] : [['idCard', now.has_id ? <a key="i" href={`/api/visits/${now.id}/photo?of=id`} target="_blank" rel="noreferrer">{t('idView')}</a> : t(now.id_taken ? 'idGone' : 'idNone')], ...(now.has_audio ? [] : [['voiceRec', t('noAudio')]])]), ...(now.in_at ? [['stayed', stay(now)]] : [])];
  return <dialog ref={box} onClose={close} onClick={(ev) => { if (ev.target === box.current) box.current.close(); }} aria-label={t('record')}><div tabIndex={-1} autoFocus>
    {now.has_photo && <img src={`/api/visits/${now.id}/photo`} alt="" />}
    <h2>{now.name}</h2><Tag v={now} t={t} />
    <p>{noteOf(now, now.flat, lang, why)}</p>
    <dl className="facts">{rows.map(([k, x]) => <div key={k}><dt>{t(k)}</dt><dd>{x}</dd></div>)}</dl>
    {now.has_audio && <figure className="audio"><figcaption>{t('voiceRec')}</figcaption><audio controls preload="metadata" src={`/api/visits/${now.id}/photo?of=audio`} /></figure>}
    {now.has_id && <img className="card" src={`/api/visits/${now.id}/photo?of=id`} alt={t('idCard')} />}
    {now.blocked && <p className="error">{t('isBlocked')}</p>}
    {now.phone && <button className={now.blocked ? '' : 'danger'} onClick={block}>{t(now.blocked ? 'unblock' : 'block')}</button>}
    {past.length > 1 && <><h3>{t('allVisits')} ({past.length})</h3><ul className="past">{past.map((x) => <li key={x.id}><button className="link" onClick={() => setOpen(x)}>{time(x.requested_at)}</button> {t('flat')} {x.flat}, {why(x.purpose)}</li>)}</ul></>}
    <div className="pair">{now.in_at && !now.out_at ? <button className="primary" onClick={out}>{t('markLeft')}</button> : <span />}<button onClick={() => box.current.close()}>{t('close')}</button></div>
  </div></dialog>;
}

function Flats({ lang: { t }, bad, flats, loadFlats, setError, show }) {
  const [pin, setPin] = useState(null), [ask, setAsk] = useState(null);
  const act = async (fn) => { setError(''); try { const r = await fn(); if (r.pin) setPin(r); await loadFlats(); return true; } catch (x) { bad(x); } };
  const add = async (ev) => { ev.preventDefault(); const form = ev.currentTarget; if (await act(() => api('/api/flats', 'POST', Object.fromEntries(new FormData(form))))) form.reset(); };
  const remove = (id) => { if (ask !== id) return setAsk(id); setAsk(null); act(() => api(`/api/flats?id=${id}`, 'DELETE')); };
  return <>
    {pin && <section className="pin" role="status"><p>{t('flat')} {pin.number}</p><strong>{pin.pin}</strong><p>{t('pinOnce')}</p><button onClick={() => setPin(null)}>{t('done')}</button></section>}
    <form className="filters" onSubmit={add}><label>{t('room')}<input name="number" required maxLength={12} /></label><label>{t('resident')}<input name="resident" required maxLength={80} /></label><button className="primary">{t('addFlat')}</button></form>
    {flats.length ? <ul className="log">{flats.map((x) => <li key={x.id}><div><b>{x.number}</b><small>{x.resident}</small></div><span className="acts"><button onClick={() => show(x.number)}>{t('visitors')}</button><button onClick={() => act(() => api('/api/flats', 'PATCH', { id: x.id }))}>{t('reset')}</button><button className="danger" onClick={() => remove(x.id)}>{t(ask === x.id ? 'sure' : 'remove')}</button></span></li>)}</ul> : <p className="note">{t('noFlats')}</p>}
  </>;
}

function Settings({ lang: { t }, bad, openGate }) {
  const [x, setX] = useState(null), [perm, setPerm] = useState('unsupported');
  useEffect(() => { api('/api/settings').then(setX, bad); setPerm('Notification' in window ? Notification.permission : 'unsupported'); }, []);
  if (!x) return null;
  const change = (method, body) => api('/api/settings', method, body).then((r) => setX({ ...x, ...r }), bad);
  return <div className="settings">
    <fieldset><legend>{t('entryRule')}</legend>{[['auto', 'ruleAuto'], ['ask', 'ruleAsk']].map(([k, label]) => <label key={k} className="check"><input type="radio" name="entry" checked={x.entry === k} onChange={() => change('PATCH', { entry: k })} />{t(label)}</label>)}</fieldset>
    <fieldset><legend>{t('idRuleT')}</legend>{[['must', 'idMust'], ['off', 'idOff']].map(([k, label]) => <label key={k} className="check"><input type="radio" name="idCard" checked={x.idCard === k} onChange={() => change('PATCH', { idCard: k })} />{t(label)}</label>)}<p className="note">{t('idKeep')}</p></fieldset>
    <fieldset><legend>{t('voiceRec')}</legend>{[['on', 'voiceOn'], ['off', 'voiceOff']].map(([k, label]) => <label key={k} className="check"><input type="radio" name="voice" checked={x.voice === k} onChange={() => change('PATCH', { voice: k })} />{t(label)}</label>)}<p className="note">{t('voiceKeep')}</p></fieldset>
    <label className="hours">{t('longRule')}<select value={x.stayHours} onChange={(ev) => change('PATCH', { stayHours: Number(ev.target.value) })}>{[4, 8, 12, 24].map((n) => <option key={n} value={n}>{n} {t('hours')}</option>)}</select></label>
    <section><h2>{t('gatePin')}</h2><p><strong className="code">{x.gatePin}</strong></p><p className="note">{t('gateNote')}</p>{!x.gatePinFixed && <button onClick={() => change('POST')}>{t('newGate')}</button>}</section>
    <section><h2>{t('alertsT')}</h2>{perm === 'default' ? <button onClick={async () => setPerm(await Notification.requestPermission())}>{t('alerts')}</button> : <p className="note">{t(perm === 'granted' ? 'alertsOn' : 'alertsOff')}</p>}</section>
    <section><h2>{t('pages')}</h2><div className="acts"><button onClick={openGate}>{t('openGate')}</button><a className="button" href="/owner">{t('openOwner')}</a></div></section>
  </div>;
}
