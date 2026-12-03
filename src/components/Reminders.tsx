import { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, Check, Clock } from 'lucide-react';
import { useStore } from '../store';
import { diffDays, formatDateTime } from '../../shared/dates';
import type { Task } from '../../shared/types';
import { inArea, isOpen, reminderDue, today } from '../lib';
import { AreaIcon } from './ui';

/** Orologio che si aggiorna ogni 30 secondi, per far scattare i promemoria mentre l'app è aperta. */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const h = window.setInterval(() => setNow(Date.now()), intervalMs);
    const onVisible = () => document.visibilityState === 'visible' && setNow(Date.now());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(h);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [intervalMs]);
  return now;
}

/** Task aperte in scadenza entro la soglia «Avviso scadenza (ore)» delle impostazioni. */
export function dueSoon(tasks: Task[], hours: number, now: number) {
  const t0 = today();
  return tasks.filter((t) => {
    if (!t.dueDate || !isOpen(t) || t.archived) return false;
    // scadenza = fine giornata della data indicata
    const end = new Date(`${t.dueDate}T23:59:59`).getTime();
    return diffDays(t.dueDate, t0) >= 0 && end - now <= hours * 3_600_000;
  });
}

export function useReminderActions() {
  const { act } = useStore();
  return {
    done: (t: Task) => act('updateTask', { id: t.id, remindAt: null }, { success: 'Promemoria archiviato' }).catch(() => undefined),
    snooze: (t: Task, minutes: number) =>
      act('updateTask', { id: t.id, remindAt: new Date(Date.now() + minutes * 60_000).toISOString() }, { success: `Ti ricordo tra ${minutes >= 60 ? `${minutes / 60} h` : `${minutes} min`}` }).catch(
        () => undefined,
      ),
  };
}

/** Avvisa con un toast quando un promemoria scatta mentre l'app è aperta (una volta per promemoria). */
export function ReminderWatcher() {
  const { data, toast, openModal } = useStore();
  const now = useNow();
  const seen = useRef(new Set<string>());
  useEffect(() => {
    for (const t of data.tasks) {
      if (!reminderDue(t, now)) continue;
      const key = `${t.id}@${t.remindAt}`;
      if (seen.current.has(key)) continue;
      seen.current.add(key);
      toast(`Promemoria: ${t.title}`, { action: { label: 'Apri', run: () => openModal({ kind: 'taskView', id: t.id }) } });
    }
  }, [data.tasks, now, toast, openModal]);
  return null;
}

/** Striscia in dashboard: promemoria scattati, con Fatto / Rimanda. Compare solo se ce ne sono. */
export function RemindersStrip() {
  const { data, area, openModal } = useStore();
  const now = useNow();
  const { done, snooze } = useReminderActions();
  const due = useMemo(
    () => data.tasks.filter((t) => inArea(t, area) && reminderDue(t, now)).sort((a, b) => (a.remindAt ?? '').localeCompare(b.remindAt ?? '')),
    [data.tasks, area, now],
  );
  if (!due.length) return null;
  return (
    <section className="reminders" aria-label="Promemoria">
      <div className="reminders-head">
        <BellRing size={16} /> {due.length === 1 ? '1 promemoria' : `${due.length} promemoria`}
      </div>
      {due.slice(0, 3).map((t) => (
        <div key={t.id} className={`reminder area-${t.area}`}>
          <AreaIcon area={t.area} />
          <button className="reminder-title" onClick={() => openModal({ kind: 'taskView', id: t.id })}>
            <strong>{t.title}</strong>
            <small>{formatDateTime(t.remindAt)}</small>
          </button>
          <button className="btn btn-sm" onClick={() => snooze(t, 60)} aria-label="Rimanda di un'ora">
            <Clock size={14} /> 1 h
          </button>
          <button className="btn btn-sm" onClick={() => done(t)} aria-label="Segna promemoria come gestito">
            <Check size={14} /> Fatto
          </button>
        </div>
      ))}
      {due.length > 3 && <span className="muted" style={{ fontSize: 12 }}>+{due.length - 3} altri in Le mie task</span>}
    </section>
  );
}
