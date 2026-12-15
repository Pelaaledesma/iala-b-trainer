import { useState } from 'react';
import type { ReactElement } from 'react';
import BuoyVisualizer from './components/BuoyVisualizer';
import ExamMode from './components/ExamMode';
import ShipLightsVisualizer from './components/ShipLightsVisualizer';
import TacticalChannelSim from './components/TacticalChannelSim';
import { BUOYS, CATEGORY_LABEL } from './data/ialaBData';
import type { BuoyCategory } from './data/ialaBData';
import { GROUP_LABEL, SHIP_SITUATIONS } from './data/rippaData';
import type { ShipGroup } from './data/rippaData';
import { loadProgress, recordSim } from './engine/storage';
import type { Progress } from './engine/storage';

type Tab = 'catalog' | 'ships' | 'sim' | 'exam';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'catalog', label: 'Balizas' },
  { id: 'ships', label: 'Luces de buques' },
  { id: 'sim', label: 'Simulador de canal' },
  { id: 'exam', label: 'Examen' },
];

export default function App(): ReactElement {
  const [tab, setTab] = useState<Tab>('catalog');
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [buoyId, setBuoyId] = useState(BUOYS[0].id);
  const [shipId, setShipId] = useState(SHIP_SITUATIONS[0].id);

  const buoy = BUOYS.find((b) => b.id === buoyId) ?? BUOYS[0];
  const ship = SHIP_SITUATIONS.find((s) => s.id === shipId) ?? SHIP_SITUATIONS[0];
  const categories = Array.from(new Set(BUOYS.map((b) => b.category))) as BuoyCategory[];
  const groups = Array.from(new Set(SHIP_SITUATIONS.map((s) => s.group))) as ShipGroup[];

  return (
    <div className="min-h-screen bg-deep">
      <header className="border-b border-panel bg-[#080f24]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-gold">Puente de mando · Región B</div>
            <h1 className="text-lg font-bold text-slate-100">Balizamiento IALA B y luces RIPPA</h1>
          </div>
          <nav className="flex flex-wrap gap-px bg-panel" aria-label="Secciones">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 text-sm ${tab === t.id ? 'bg-gold font-bold text-deep' : 'bg-deep text-slate-300 hover:text-gold'}`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-4">
        {tab === 'catalog' ? (
          <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
            <aside className="flex flex-col gap-3">
              {categories.map((c) => (
                <div key={c} className="border border-panel bg-[#0a1230]">
                  <div className="border-b border-panel px-3 py-2 text-[10px] uppercase tracking-widest text-gold">
                    {CATEGORY_LABEL[c]}
                  </div>
                  {BUOYS.filter((b) => b.category === c).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBuoyId(b.id)}
                      className={`block w-full px-3 py-2 text-left text-sm ${buoyId === b.id ? 'bg-panel text-gold' : 'text-slate-300 hover:bg-panel'}`}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>
              ))}
            </aside>
            <section className="min-w-0">
              <BuoyVisualizer def={buoy} />
            </section>
          </div>
        ) : null}

        {tab === 'ships' ? (
          <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
            <aside className="flex flex-col gap-3">
              {groups.map((g) => (
                <div key={g} className="border border-panel bg-[#0a1230]">
                  <div className="border-b border-panel px-3 py-2 text-[10px] uppercase tracking-widest text-gold">
                    {GROUP_LABEL[g]}
                  </div>
                  {SHIP_SITUATIONS.filter((s) => s.group === g).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setShipId(s.id)}
                      className={`block w-full px-3 py-2 text-left text-sm ${shipId === s.id ? 'bg-panel text-gold' : 'text-slate-300 hover:bg-panel'}`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              ))}
            </aside>
            <section className="min-w-0">
              <ShipLightsVisualizer key={ship.id} situation={ship} />
            </section>
          </div>
        ) : null}

        {tab === 'sim' ? (
          <TacticalChannelSim
            onFinish={(difficulty, score) => setProgress((p) => recordSim(p, difficulty, score))}
          />
        ) : null}

        {tab === 'exam' ? <ExamMode progress={progress} onProgress={setProgress} /> : null}
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-6 pt-2 font-mono text-[10px] text-slate-500">
        Material didáctico. No sustituye las publicaciones náuticas oficiales ni el RIPPA vigente.
      </footer>
    </div>
  );
}
