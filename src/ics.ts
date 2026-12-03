import type { Task } from '../shared/types';

// File .ics con allarme: aperto sul telefono finisce nel Calendario e la notifica la manda il sistema,
// anche ad app chiusa. È l'unico modo per avere notifiche native da questa versione dell'app.

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function canExportIcs(t: Task) {
  return !!(t.remindAt || t.dueDate);
}

export function taskToIcs(t: Task): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Work center//IT', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT'];
  lines.push(`UID:${t.id}@workcenter`, `DTSTAMP:${utc(new Date())}`, `SUMMARY:${esc(t.title)}`);
  const desc = [t.area === 'personale' ? 'Personale' : 'Lavoro', t.description].filter(Boolean).join(' — ');
  if (desc) lines.push(`DESCRIPTION:${esc(desc)}`);
  if (t.remindAt) {
    const start = new Date(t.remindAt);
    lines.push(`DTSTART:${utc(start)}`, `DTEND:${utc(new Date(start.getTime() + 15 * 60_000))}`);
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t.title)}`, 'TRIGGER:PT0M', 'END:VALARM');
  } else if (t.dueDate) {
    const d = t.dueDate.replace(/-/g, '');
    const next = new Date(`${t.dueDate}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, '')}`);
    // avviso alle 9:00 del giorno di scadenza
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:Scadenza: ${esc(t.title)}`, 'TRIGGER;RELATED=START:PT9H', 'END:VALARM');
  }
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function icsFileName(t: Task) {
  const slug = t.title.toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'task';
  return `${slug}.ics`;
}
