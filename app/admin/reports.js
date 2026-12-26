'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/ui';

const hour = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
const day = (k, long) => new Date(`${k}T12:00:00Z`).toLocaleDateString('en-IN', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' });

// One measure, one colour. The value shows on hover, focus or touch, and the busiest bar is labelled.
function Columns({ title, rows, every, name, full, t }) {
  const top = Math.max(1, ...rows.map((r) => r.n)), peak = rows.findIndex((r) => r.n === top);
  return <section><h2>{title}</h2>
    <div className="cols" role="img" aria-label={`${title}: ${rows.filter((r) => r.n).map((r) => `${full(r.k)} ${r.n}`).join(', ')}`}>
      {rows.map((r, i) => <div key={r.k} className={`col${i === peak ? ' peak' : ''}${i < 3 ? ' first' : i > rows.length - 4 ? ' last' : ''}`} tabIndex={r.n ? 0 : undefined}>
        <span className="bar-area"><i style={{ height: `${(100 * r.n) / top}%` }}>{i === peak && <b>{r.n}</b>}</i></span>
        <small>{i % every === 0 ? name(r.k) : ''}</small><em className="tip">{full(r.k)}: {r.n}</em></div>)}</div>
    <details><summary>{t('asTable')}</summary><table><tbody>{rows.filter((r) => r.n).map((r) => <tr key={r.k}><td>{full(r.k)}</td><td>{r.n}</td></tr>)}</tbody></table></details></section>;
}
function Rows({ title, rows, name }) {
  const top = Math.max(1, ...rows.map((r) => r.n));
  return <section><h2>{title}</h2><ul className="rows">{rows.map((r) => <li key={r.k}><span>{name(r.k)}</span><span className="track"><i style={{ width: `${(100 * r.n) / top}%` }} /></span><b>{r.n}</b></li>)}</ul></section>;
}

export default function Reports({ lang: { t, why }, bad }) {
  const [days, setDays] = useState(7), [x, setX] = useState(null);
  useEffect(() => { let live = true; api(`/api/report?days=${days}`).then((r) => live && setX(r), bad); return () => { live = false; }; }, [days]);
  const pick = <div className="seg" role="group" aria-label={t('reports')}>{[7, 30].map((n) => <button key={n} aria-pressed={days === n} onClick={() => setDays(n)}>{t(`days${n}`)}</button>)}</div>;
  if (!x) return pick;
  const stay = x.stay == null ? '–' : x.stay < 60 ? `${x.stay} min` : `${Math.floor(x.stay / 60)} h ${x.stay % 60} min`;
  return <>{pick}
    <dl className="counts"><div className="big"><dt>{t('visitorsTab')}</dt><dd>{x.total}</dd></div><div><dt>{t('withPass')}</dt><dd>{x.passes}</dd></div><div><dt>{t('avgStay')}</dt><dd>{stay}</dd></div></dl>
    {x.total === 0 ? <p className="note">{t('noReport')}</p> : <>
      <Columns t={t} title={t('perDay')} rows={x.byDay} every={days === 7 ? 1 : 5} name={(k) => day(k)} full={(k) => day(k, true)} />
      <Columns t={t} title={t('perHour')} rows={x.byHour} every={6} name={hour} full={(h) => `${hour(h)} – ${hour((h + 1) % 24)}`} />
      <div className="two"><Rows title={t('purpose')} rows={x.byWhy} name={why} /><Rows title={t('topFlats')} rows={x.byFlat} name={(k) => `${t('flat')} ${k}`} /></div></>}
  </>;
}
