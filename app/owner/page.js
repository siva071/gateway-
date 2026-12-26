'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, Login, noteOf, notify, statusOf, time, useFresh, useLang, useSession } from '@/lib/ui';

export default function Owner() {
  const lang = useLang(), s = useSession('owner');
  const { t, e, why, Toggle } = lang;
  const [visits, setVisits] = useState([]), [error, setError] = useState(''), [perm, setPerm] = useState('granted');
  const seen = useRef(new Set()), loaded = useRef(false);
  useEffect(() => { setPerm('Notification' in window ? Notification.permission : 'unsupported'); }, []);

  const load = useCallback(async () => {
    try {
      const rows = await api('/api/visits');
      const first = seen.current.size === 0 && !loaded.current;
      for (const v of rows) if (v.purpose !== 'resident' && ['pending', 'approved'].includes(v.status) && !seen.current.has(v.id)) {
        seen.current.add(v.id);
        if (first && v.status !== 'pending') continue;
        navigator.vibrate?.([200, 100, 200]);
        notify(`${v.name}: ${t(v.status === 'pending' ? 'atGate' : 'entered')}`, noteOf(v, s.me.number, lang.lang, why));
      }
      loaded.current = true;
      setVisits(rows); setError('');
    } catch (x) { x.message === 'login' ? s.expired() : setError(e(x.message)); }
  }, [t]);
  const latest = useRef(load); latest.current = load;
  useEffect(() => {
    if (!s.me) return;
    latest.current(); const id = setInterval(() => latest.current(), 3000);
    return () => clearInterval(id);
  }, [s.me]);

  useFresh(false);
  if (s.me === undefined) return null;
  if (!s.me) return <Login role="owner" onDone={s.refresh} lang={lang} />;
  const decide = async (id, decision) => { try { await api(`/api/visits/${id}`, 'PATCH', { decision }); await load(); } catch (x) { await load(); setError(e(x.message)); } };
  const waiting = visits.filter((v) => v.status === 'pending'), old = visits.filter((v) => v.status !== 'pending');
  return <main className="narrow">
    <div className="bar"><b className="brand">{t('flat')} {s.me.number}</b><span>{Toggle} <button className="link" onClick={s.logout}>{t('logout')}</button></span></div>
    <p className="error" role="alert">{error}</p>
    <div aria-live="assertive">{waiting.length === 0 ? <section className="empty"><h1>{t('nobody')}</h1><p>{t('nobodyS')}</p></section>
      : waiting.map((v) => <section key={v.id} className="request">
        {v.has_photo && <img src={`/api/visits/${v.id}/photo`} alt="" />}
        <p>{t('atGate')}</p><h1>{v.name}</h1>
        <p>{why(v.purpose)}, <a href={`tel:+91${v.phone}`}>{v.phone}</a></p>
        <div className="pair"><button className="primary" onClick={() => decide(v.id, 'approved')}>{t('approve')}</button><button className="danger" onClick={() => decide(v.id, 'denied')}>{t('deny')}</button></div>
      </section>)}</div>
    <Passes t={t} e={e} number={s.me.number} />
    {perm === 'default' && <button onClick={async () => setPerm(await Notification.requestPermission())}>{t('alerts')}</button>}
    {old.length > 0 && <><h2>{t('history')}</h2><ul className="log">{old.map((v) => <li key={v.id}><div className="who">{v.has_photo && <img src={`/api/visits/${v.id}/photo`} alt="" loading="lazy" />}<div><b>{v.name}</b><small>{noteOf(v, s.me.number, lang.lang, why)}</small></div></div>
      <span className={`tag ${statusOf(v)}`}>{t(statusOf(v))}</span></li>)}</ul></>}
  </main>;
}

// Codes for guests the resident expects.
function Passes({ t, e, number }) {
  const [list, setList] = useState([]), [days, setDays] = useState(1), [error, setError] = useState(''), [done, setDone] = useState(null);
  const load = () => api('/api/passes').then(setList, () => {});
  useEffect(() => { load(); const id = setInterval(load, 10000); return () => clearInterval(id); }, []);
  const add = async (ev) => {
    ev.preventDefault(); const form = ev.currentTarget; setError('');
    try { await api('/api/passes', 'POST', { name: new FormData(form).get('name'), days }); form.reset(); load(); } catch (x) { setError(e(x.message)); }
  };
  // The last moment shown is a minute before midnight, so the date is the last valid day.
  const till = (p) => time(new Date(p.valid_until) - 60000);
  const share = async (p) => {
    const text = `${t('flat')} ${number}. ${t('passFor')}: ${p.code}. ${p.name}, ${t('until')} ${till(p)}. ${location.host}`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setDone(p.id); } } catch {}
  };
  return <section className="passes"><h2>{t('expect')}</h2><p className="note">{t('expectS')}</p>
    <form onSubmit={add}><label>{t('guestName')}<input name="name" required maxLength={80} autoComplete="off" /></label>
      <fieldset><legend>{t('validFor')}</legend>{[1, 3, 7].map((n) => <label key={n} className="chip"><input type="radio" name="days" checked={days === n} onChange={() => setDays(n)} /><span>{t(`d${n}`)}</span></label>)}</fieldset>
      <p className="error" role="alert">{error}</p><button className="primary">{t('makePass')}</button></form>
    {list.map((p) => <div key={p.id} className="ticket"><div><small>{p.name}</small><strong>{p.code}</strong><small>{t('until')} {till(p)}</small></div>
      <div><button onClick={() => share(p)}>{t(done === p.id ? 'copied' : 'share')}</button><button className="link" onClick={() => api(`/api/passes?id=${p.id}`, 'DELETE').then(load, load)}>{t('cancel')}</button></div></div>)}
  </section>;
}
