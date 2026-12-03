import { useState, type FormEvent } from 'react';
import { Bell, Briefcase, CalendarDays, House, SlidersHorizontal } from 'lucide-react';
import { useStore } from '../store';
import { AREAS, AREA_LABEL, type Area } from '../../shared/constants';
import { addDays } from '../../shared/dates';
import { cx, reminderPreset, today } from '../lib';
import { Modal } from '../components/ui';

type Due = 'none' | 'today' | 'tomorrow' | 'pick';
type Rem = 'none' | 'later' | 'evening' | 'tomorrow';

/** Inserimento rapido a una mano: titolo, lavoro/personale, scadenza e promemoria con un tocco. */
export function QuickAdd({ area: initialArea, onClose }: { area?: Area; onClose: () => void }) {
  const { act, openModal, area: areaFilter } = useStore();
  const [title, setTitle] = useState('');
  const [area, setArea] = useState<Area>(initialArea ?? (areaFilter === 'tutte' ? 'lavoro' : areaFilter));
  const [due, setDue] = useState<Due>('none');
  const [pick, setPick] = useState(addDays(today(), 2));
  const [rem, setRem] = useState<Rem>('none');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const dueDate = due === 'today' ? today() : due === 'tomorrow' ? addDays(today(), 1) : due === 'pick' ? pick : null;

  async function save(e?: FormEvent, again = false) {
    e?.preventDefault();
    if (!title.trim()) return setError('Scrivi cosa devi fare.');
    setBusy(true);
    setError(null);
    try {
      await act(
        'createTask',
        { title: title.trim(), area, dueDate, remindAt: rem === 'none' ? null : reminderPreset(rem), projectName: '' },
        { success: `Task ${area === 'personale' ? 'personale' : 'di lavoro'} creata`, undo: (r) => (r.createdId ? { action: 'deleteTask', payload: { id: r.createdId } } : null) },
      );
      if (again) {
        setTitle('');
        setRem('none');
      } else onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Nuova task veloce" size="small" onClose={onClose}>
      <form className="quick" onSubmit={(e) => save(e)}>
        <input
          className="input quick-title"
          data-autofocus
          placeholder="Cosa devi fare?"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          enterKeyHint="done"
          aria-label="Titolo"
        />
        <div className="area-pick big" role="radiogroup" aria-label="Area">
          {AREAS.map((a) => (
            <button key={a} type="button" className={cx(`area-${a}`, area === a && 'active')} aria-pressed={area === a} onClick={() => setArea(a)}>
              {a === 'lavoro' ? <Briefcase size={18} /> : <House size={18} />} {AREA_LABEL[a]}
            </button>
          ))}
        </div>
        <div className="quick-row">
          <span className="field-label">
            <CalendarDays size={13} /> Scadenza
          </span>
          <div className="chips">
            {(
              [
                ['none', 'Nessuna'],
                ['today', 'Oggi'],
                ['tomorrow', 'Domani'],
                ['pick', 'Data…'],
              ] as [Due, string][]
            ).map(([k, l]) => (
              <button key={k} type="button" className={cx('chip', due === k && 'active')} onClick={() => setDue(k)}>
                {l}
              </button>
            ))}
          </div>
          {due === 'pick' && <input className="input" type="date" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Data di scadenza" />}
        </div>
        <div className="quick-row">
          <span className="field-label">
            <Bell size={13} /> Promemoria
          </span>
          <div className="chips">
            {(
              [
                ['none', 'Nessuno'],
                ['later', 'Tra 1 h'],
                ['evening', 'Stasera'],
                ['tomorrow', 'Domani 9:00'],
              ] as [Rem, string][]
            ).map(([k, l]) => (
              <button key={k} type="button" className={cx('chip', rem === k && 'active')} onClick={() => setRem(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <button type="submit" className="btn btn-primary quick-save" disabled={busy}>
          Salva
        </button>
        <div className="quick-foot">
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => save(undefined, true)}>
            Salva e aggiungi un'altra
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => openModal({ kind: 'taskEditor', id: null, defaults: { area, title, dueDate: dueDate ?? undefined } })}>
            <SlidersHorizontal size={14} /> Tutti i dettagli
          </button>
        </div>
      </form>
    </Modal>
  );
}
