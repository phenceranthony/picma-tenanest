'use client';
import { useState } from 'react';

const units = Array.from({ length: 12 }, (_, i) => ({
  no: `${'AB'[i % 2]}${101 + i}`, building: i % 2 ? 'Palm Block (DEMO)' : 'Acacia Block (DEMO)', rent: 450000 + (i % 4) * 150000,
  tenant: i % 5 === 3 ? '' : `Demo Tenant ${i + 1}`, paid: i % 3 !== 1,
}));
const ugx = (n: number) => `UGX ${n.toLocaleString('en-UG')}`;
const VIEWS = ['Dashboard', 'Properties', 'Units', 'Tenants', 'Invoices', 'Payments', 'Maintenance', 'Finance'];
const TOUR = [['Dashboard', 'Totals for the whole portfolio.'], ['Units', 'Click any unit to open it.'], ['Invoices', 'Who has been billed and who has paid.'], ['Maintenance', 'Repairs and their progress.']];

export default function Demo() {
  const [view, setView] = useState('Dashboard');
  const [open, setOpen] = useState('');
  const [step, setStep] = useState(-1);
  const let_ = units.filter((u) => u.tenant), billed = let_.reduce((s, u) => s + u.rent, 0), got = let_.filter((u) => u.paid).reduce((s, u) => s + u.rent, 0);
  const tour = (n: number) => { setStep(n < TOUR.length ? n : -1); if (TOUR[n]) setView(TOUR[n][0]); };
  const table = (head: string[], rows: React.ReactNode[][]) => (
    <div className="card scroll"><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>
  );
  const stats: [string, string | number][] = [['Properties', 1], ['Buildings', 2], ['Units', units.length], ['Occupied', let_.length], ['Vacant', units.length - let_.length], ['Occupancy', `${Math.round((100 * let_.length) / units.length)}%`]];
  const unit = units.find((u) => u.no === open);
  return (
    <div className="shell">
      <aside>
        <span className="brand"><img src="/icon.png" alt="" width={36} height={36} /><span>PICMA<small>TenaNest DEMO</small></span></span>
        <nav>{VIEWS.map((v) => <button key={v} aria-current={v === view ? 'page' : undefined} onClick={() => setView(v)}>{v}</button>)}</nav>
      </aside>
      <div className="content">
        <div className="bar"><strong>DEMO: sample data only, nothing is saved or sent</strong><button className="btn-gold" onClick={() => tour(0)}>Guided tour</button></div>
        {step >= 0 && <div className="card tour" role="status">{TOUR[step][1]} <button className="btn-gold" onClick={() => tour(step + 1)}>{step === TOUR.length - 1 ? 'Finish' : 'Next'}</button></div>}
        <h1>{view}</h1>
        {view === 'Dashboard' && <div className="stats">{stats.map(([k, v]) => <div className="card" key={k}><span>{k}</span><strong>{v}</strong></div>)}</div>}
        {view === 'Properties' && table(['Property', 'Buildings', 'Units'], [['Sunrise Estate (DEMO)', 2, units.length]])}
        {view === 'Units' && <>
          <div className="stats">{units.map((u) => <button className="card" key={u.no} onClick={() => setOpen(u.no)}><strong>{u.no}</strong><span>{u.tenant ? 'Occupied' : 'Vacant'}</span></button>)}</div>
          {unit && <div className="card"><h2>Unit {unit.no}</h2><p>{unit.building}<br />{ugx(unit.rent)} a month<br />{unit.tenant || 'Vacant'}</p></div>}
        </>}
        {view === 'Tenants' && table(['Tenant', 'Unit'], let_.map((u) => [u.tenant, u.no]))}
        {view === 'Invoices' && table(['Unit', 'Amount', 'Status'], let_.map((u) => [u.no, ugx(u.rent), u.paid ? 'Paid' : 'Due']))}
        {view === 'Payments' && table(['Unit', 'Received', 'Method'], let_.filter((u) => u.paid).map((u, i) => [u.no, ugx(u.rent), ['Cash', 'Bank', 'Mobile money'][i % 3]]))}
        {view === 'Maintenance' && table(['Unit', 'Request', 'Progress'], [['A101', 'Leaking tap', 'Assigned'], ['B104', 'Broken lock', 'Done'], ['A107', 'Socket fault', 'New']])}
        {view === 'Finance' && table(['Summary', 'Amount'], [['Billed', ugx(billed)], ['Collected', ugx(got)], ['Outstanding', ugx(billed - got)]])}
      </div>
    </div>
  );
}
