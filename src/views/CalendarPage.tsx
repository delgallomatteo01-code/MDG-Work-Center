import { useMemo } from 'react';
import { useStore } from '../store';
import { CalendarGrid } from '../components/CalendarGrid';
import { AreaSwitch } from '../components/AreaSwitch';
import { inArea } from '../lib';

export function CalendarPage() {
  const { data, openModal, area } = useStore();
  // Tutte le task non archiviate dell'area scelta, completate incluse; il clic apre l'editor.
  const tasks = useMemo(() => data.tasks.filter((t) => !t.archived && inArea(t, area)), [data.tasks, area]);
  return (
    <>
      <div className="section-head">
        <div>
          <div className="eyebrow">Scadenze</div>
          <h2>Controlla sovrapposizioni e giornate più cariche</h2>
        </div>
        <AreaSwitch />
      </div>
      <div className="card" style={{ padding: 16 }}>
        <CalendarGrid tasks={tasks} projects={data.projects} onOpen={(t) => openModal({ kind: 'taskEditor', id: t.id })} />
      </div>
    </>
  );
}
