import { useEffect, useRef, useState } from 'react';
import { me } from '../content';
import { emit } from '../lib/bus';
import { introAt, skippable } from '../lib/intro';
import Quests, { useQuests } from './Quests';
import './Nav.css';

const left = [['work', 'Work'], ['path', 'Path'], ['stack', 'Stack']], right = [['human', 'Human'], ['ask', 'Ask'], ['talk', 'Talk']];
const all = [...left, ...right];

export default function Nav() {
  const menu = useRef<HTMLDialogElement>(null);
  const [here, setHere] = useState(''), quests = useQuests();

  useEffect(() => {
    const gone = new AbortController(), stop = skippable();
    introAt(Infinity, gone.signal).then(() => { stop(); emit('intro:done'); });
    return () => { gone.abort(); stop(); };
  }, []);

  useEffect(() => {
    const parts = all.map(([id]) => document.getElementById(id));
    let queued = 0;
    const read = () => {
      queued = 0;
      let id = '';
      for (const p of parts) if (p && p.getBoundingClientRect().top <= innerHeight * .4) id = p.id;
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) id = 'talk';
      setHere(id);
    };
    const queue = () => { queued ||= requestAnimationFrame(read); };
    const size = new ResizeObserver(queue); size.observe(document.body);
    addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue); read();
    return () => { removeEventListener('scroll', queue); removeEventListener('resize', queue); size.disconnect(); cancelAnimationFrame(queued); };
  }, []);

  /* The menu exists only on phones; a rotation to landscape must not leave it open. */
  useEffect(() => {
    const wide = matchMedia('(min-width: 761px)'), close = () => menu.current?.close();
    wide.addEventListener('change', close); return () => wide.removeEventListener('change', close);
  }, []);

  const links = (list: string[][]) => <ul className="nav-links">{list.map(([id, label]) =>
    <li key={id}><a className="nav-ink" href={`#${id}`} aria-current={here === id || undefined}>{label}</a></li>)}</ul>;
  return (
    <header className="nav">
      <a className="btn nav-skip" href="#work">Skip to the projects</a>
      <div className="veil" />
      <nav aria-label="Sections">
        {links(left)}
        <a className="nm nav-ink" href="#top">
          <span className="sr">{me.name}, back to the top</span>
          <svg aria-hidden="true">
            {me.name.split(' ').map((w, k) => <text className={`nm-w nm-${'ab'[k]}`} key={w}>{[...w].map((c, i) => <tspan className={`nm-l nm-${k * 5 + i}`} key={i}>{c}</tspan>)}</text>)}
          </svg>
        </a>
        <div className="nav-end">
          {links(right)}
          <Quests {...quests} />
          <button className="nav-ink nav-open" aria-haspopup="dialog" onClick={() => menu.current!.showModal()}>Menu</button>
        </div>
      </nav>
      <dialog className="menu" ref={menu} aria-label="Menu">
        <button className="menu-shut" onClick={() => menu.current!.close()}>Close</button>
        <Quests {...quests} menu />
        <ul>{all.map(([id, label]) =>
          <li key={id}><a className={`menu-${id}`} href={`#${id}`} aria-current={here === id || undefined} onClick={() => menu.current!.close()}>{label}</a></li>)}</ul>
      </dialog>
    </header>
  );
}
