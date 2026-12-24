'use client';
import { useEffect, useRef, useState } from 'react';

// camera per stop: zoom, vertical shift (vh), turn (deg)
const STOPS = [
  { id: 'exterior', floor: 'Exterior', label: 'PICMA Tower', s: 1, y: 0, r: -24 },
  { id: 'lobby', floor: 'Ground', label: 'Lobby', s: 2.2, y: -26, r: -8 },
  { id: 'residence', floor: 'Level 12', label: 'Mid-rise residence', s: 2.2, y: 40, r: -34 },
  { id: 'penthouse', floor: 'Level 24', label: 'Penthouse and plans', s: 1.7, y: 78, r: -18 },
];

export default function Tower({ children }: { children: React.ReactNode }) {
  const tower = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null);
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
      const mix = (k: 's' | 'y' | 'r') => STOPS[i][k] + (STOPS[i + 1][k] - STOPS[i][k]) * t;
      root.current?.style.setProperty('--p', String(p));
      if (tower.current) tower.current.style.transform = still.matches ? '' : `translateY(${mix('y')}vh) scale(${mix('s')}) rotateY(${mix('r')}deg)`;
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
        <div className="sky" /><div className="city" />
        <div className="tower" ref={tower}>
          <div className="face front"><div className="crown" /><div className="door" /></div>
          <div className="face side" />
        </div>
      </div>
      <div className="hud" aria-hidden="true"><strong>{STOPS[at].floor}</strong><span>{STOPS[at].label}</span></div>
      <nav className="rail" aria-label="Floors">
        {STOPS.map((s, i) => <a key={s.id} href={`#${s.id}`} aria-current={i === at ? 'step' : undefined}><span>{s.floor}</span></a>)}
      </nav>
      {children}
    </div>
  );
}
