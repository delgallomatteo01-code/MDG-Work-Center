import { useMemo, useState } from 'react';
import { Bell, ChevronDown, Inbox } from 'lucide-react';
import { useStore } from '../store';
import { TASK_STATUSES, type TaskStatus } from '../../shared/constants';
import { addDays } from '../../shared/dates';
import type { Task } from '../../shared/types';
import { PRIORITY_COLOR, STATUS_COLOR, cx, isOpen, today as getToday } from '../lib';
import { AreaIcon, Due, Empty } from '../components/ui';

/**
 * Vista telefono, pensata per una mano: lista di task come note, nessun trascinamento.
 * Cerchio a sinistra = completa/riapri, tocco sul testo = dettaglio, pillola = cambio stato.
 */
export function MobileTaskList({ tasks }: { tasks: Task[] }) {
  const [showDone, setShowDone] = useState(false);
  const today = getToday();
  const groups = useMemo(() => {
    const open = tasks.filter(isOpen);
    const by = (f: (t: Task) => boolean) => open.filter(f);
    return [
      { key: 'overdue', label: 'Scadute', items: by((t) => !!t.dueDate && t.dueDate < today), tone: 'danger' },
      { key: 'today', label: 'Oggi', items: by((t) => t.dueDate === today) },
      { key: 'next', label: 'Prossimi 7 giorni', items: by((t) => !!t.dueDate && t.dueDate > today && t.dueDate <= addDays(today, 7)) },
      { key: 'later', label: 'Più avanti', items: by((t) => !!t.dueDate && t.dueDate > addDays(today, 7)) },
      { key: 'none', label: 'Senza scadenza', items: by((t) => !t.dueDate) },
    ].filter((g) => g.items.length);
  }, [tasks, today]);
  const done = tasks.filter((t) => !isOpen(t));

  if (!tasks.length)
    return (
      <div className="card">
        <Empty icon={<Inbox size={28} />} title="Nessuna task">
          Tocca + in basso per aggiungerne una.
        </Empty>
      </div>
    );

  return (
    <div className="mlist">
      {groups.map((g) => (
        <section key={g.key} className="mgroup">
          <h3 className={cx(g.tone === 'danger' && 'danger')}>
            {g.label} <span>{g.items.length}</span>
          </h3>
          {g.items.map((t) => (
            <MobileRow key={t.id} task={t} />
          ))}
        </section>
      ))}
      {done.length > 0 && (
        <section className="mgroup">
          <button className={cx('mgroup-toggle', showDone && 'open')} onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}>
            Completate <span>{done.length}</span>
            <ChevronDown size={16} />
          </button>
          {showDone && done.map((t) => <MobileRow key={t.id} task={t} />)}
        </section>
      )}
    </div>
  );
}

function MobileRow({ task: t }: { task: Task }) {
  const { data, act, openModal } = useStore();
  const completed = t.status === 'Completato';
  const snapshot = () => ({ task: t, template: t.recurrenceId ? data.templates.find((x) => x.id === t.recurrenceId) ?? null : null });
  const setStatus = (status: TaskStatus, msg: string) =>
    act('updateTask', { id: t.id, status }, { success: msg, undo: () => ({ action: 'restoreTaskSnapshot', payload: snapshot() }) }).catch(() => undefined);

  return (
    <div className={cx('mrow', `area-${t.area}`, completed && 'done')}>
      <button
        className="mcheck"
        aria-label={completed ? 'Riapri task' : 'Segna come completata'}
        aria-pressed={completed}
        onClick={() => setStatus(completed ? 'Da iniziare' : 'Completato', completed ? 'Task riaperta' : 'Task completata')}
      >
        <span style={{ ['--c' as string]: PRIORITY_COLOR[t.priority] }} />
      </button>
      <button className="mbody" onClick={() => openModal({ kind: 'taskView', id: t.id })}>
        <strong>{t.title}</strong>
        <span className="mmeta">
          <AreaIcon area={t.area} size={13} />
          <Due task={t} compact />
          {t.remindAt && !completed && (
            <span className="due" title="Promemoria">
              <Bell size={12} />
            </span>
          )}
        </span>
      </button>
      <label className="mstatus" style={{ ['--c' as string]: STATUS_COLOR[t.status] }}>
        <span className="sr-only">Stato</span>
        <select value={t.status} onChange={(e) => setStatus(e.target.value as TaskStatus, `Stato: ${e.target.value}`)}>
          {TASK_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <span className="dot" />
      </label>
    </div>
  );
}
