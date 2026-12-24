'use client';
import { useEffect, useRef, useState } from 'react';

// camera per stop on the photo: zoom and vertical focus (%)
const STOPS = [
  { id: 'exterior', floor: 'Exterior', label: 'PICMA Tower', s: 1, y: 28 },
  { id: 'lobby', floor: 'Ground', label: 'Lobby', s: 1.3, y: 100 },
  { id: 'residence', floor: 'Level 12', label: 'Mid-rise residence', s: 1.35, y: 55 },
  { id: 'penthouse', floor: 'Level 24', label: 'Penthouse and plans', s: 1.1, y: 0 },
];

export default function Tower({ children }: { children: React.ReactNode }) {
  const photo = useRef<HTMLImageElement>(null), root = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const draw = () => {
      frame = 0;
      const tops = STOPS.map((st) => document.getElementById(st.id)?.offsetTop ?? 0);
      let i = 0;
      while (i < STOPS.length - 2 && scrollY >= tops[i + 1]) i++;
      const u = Math.min(1, Math.max(0, (scrollY - tops[i]) / Math.max(1, tops[i + 1] - tops[i])));
      const t = u * u * (3 - 2 * u);
      const mix = (k: 's' | 'y') => STOPS[i][k] + (STOPS[i + 1][k] - STOPS[i][k]) * t;
      root.current?.style.setProperty('--p', String((i + u) / (STOPS.length - 1)));
      const el = photo.current;
      if (el) {
        el.style.objectPosition = `65% ${still.matches ? 28 : mix('y')}%`;
        el.style.transform = still.matches ? '' : `scale(${mix('s')})`;
        el.style.transformOrigin = `65% ${mix('y')}%`;
      }
      setAt(Math.round(i + u));
    };
    const ask = () => { frame ||= requestAnimationFrame(draw); };
    draw();
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); still.addEventListener('change', ask);
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', ask); removeEventListener('resize', ask); still.removeEventListener('change', ask); };
  }, []);
  return (
    <div ref={root} className="experience">
      <div className="stage" aria-hidden="true">
        <img ref={photo} className="photo" src="/media/tower" alt="" />
        <div className="sky" />
      </div>
      <div className="hud" aria-hidden="true"><strong>{STOPS[at].floor}</strong><span>{STOPS[at].label}</span></div>
      <nav className="rail" aria-label="Floors">
        {STOPS.map((s, i) => <a key={s.id} href={`#${s.id}`} aria-current={i === at ? 'step' : undefined}><span>{s.floor}</span></a>)}
      </nav>
      {children}
    </div>
  );
}
