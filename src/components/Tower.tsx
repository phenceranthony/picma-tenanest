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
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      const x = p * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(x));
      const t = (x - i) ** 2 * (3 - 2 * (x - i));
      const mix = (k: 's' | 'y') => STOPS[i][k] + (STOPS[i + 1][k] - STOPS[i][k]) * t;
      root.current?.style.setProperty('--p', String(p));
      const el = photo.current;
      if (el) {
        el.style.objectPosition = `65% ${still.matches ? 28 : mix('y')}%`;
        el.style.transform = still.matches ? '' : `scale(${mix('s')})`;
        el.style.transformOrigin = `65% ${mix('y')}%`;
      }
      setAt(Math.round(x));
    };
    const ask = () => { frame ||= requestAnimationFrame(draw); };
    draw();
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); still.addEventListener('change', ask);
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', ask); removeEventListener('resize', ask); still.removeEventListener('change', ask); };
  }, []);
  return (
    <div ref={root} className="experience">
      <div className="stage" aria-hidden="true">
        <img ref={photo} className="photo" src="/towers.jpg" alt="" />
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
