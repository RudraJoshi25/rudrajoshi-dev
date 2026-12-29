import { useEffect, useId, useRef, useState } from 'react';
import { quests } from '../content';
import { emit, on, type QuestId } from '../lib/bus';
import './Quests.css';

const KEY = 'quests', total = quests.length;
const load = (): QuestId[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return quests.map(q => q.id).filter(id => v.includes(id)); } catch { return []; } };

/** One record, shown twice: in the bar and, on phones, in the menu. */
export function useQuests() {
  const [done, setDone] = useState<QuestId[]>([]);
  const [news, setNews] = useState<{ n: number; label: string } | null>(null);

  useEffect(() => {
    let mine = load(); setDone(mine);
    const timers = new Set<number>(), later = (f: () => void, ms: number) => { timers.add(window.setTimeout(f, ms)); };
    let hide = 0;
    const off = on('quest', id => {
      if (mine.includes(id)) return;
      mine = [...mine, id];
      try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch { /* private mode: they last for this visit */ }
      setNews({ n: mine.length, label: quests.find(q => q.id === id)!.label });
      later(() => setDone(mine), 600);                         // the signal reaches the counter first
      clearTimeout(hide); hide = window.setTimeout(() => setNews(null), mine.length === total ? 7600 : 5200); timers.add(hide);
      if (mine.length === total) later(() => {
        document.documentElement.classList.add('fired'); emit('fire');
        later(() => document.documentElement.classList.remove('fired'), 1500);
      }, 900);
    });
    return () => { off(); timers.forEach(clearTimeout); document.documentElement.classList.remove('fired'); };
  }, []);

  return { done, news, seen: () => setNews(null) };
}

export default function Quests({ done, news, seen, menu }: ReturnType<typeof useQuests> & { menu?: boolean }) {
  const [open, setOpen] = useState(false), id = useId();
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  const toggle = () => { if (!open) emit('specs', false); setOpen(!open); seen(); };   // the list and the specs share a corner

  useEffect(() => {
    if (!open) return;
    const press = (e: PointerEvent) => { if (!box.current!.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current!.focus(); } };
    document.addEventListener('pointerdown', press); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', press); document.removeEventListener('keydown', key); };
  }, [open]);

  return (
    <div className={done.length ? 'q q-some' : 'q'} ref={box}>
      <button className="nav-ink q-count" ref={button} aria-expanded={open} aria-controls={id} onClick={toggle}>
        <span>Quests <span className="q-n">{done.length}/{total}</span><span className="sr"> done</span></span>
      </button>
      <ul className="q-list" id={id} hidden={!open}>{quests.map(q => {
        const ok = done.includes(q.id);
        return <li key={q.id} className={ok ? 'q-done' : undefined}>{q.label}{ok && <span className="sr">, done</span>}</li>;
      })}</ul>
      {news && !menu && <span className="q-axon" key={news.n} aria-hidden="true" />}
      {!menu && <div role="status">{news && !open && <p className={news.n === total ? 'q-news q-last' : 'q-news'} key={news.n}><strong>{news.n === total ? 'All five done' : news.label}</strong>{' '}<span>{news.n === total ? 'Thanks for playing.' : `Done, ${total - news.n} to go.`}</span></p>}</div>}
    </div>
  );
}
