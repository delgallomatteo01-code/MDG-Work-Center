import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import initSqlJs from 'sql.js';
import { migrate, wrapDatabase } from '../server/db.browser';

describe('migrazione dati esistenti (build Artifact)', () => {
  it('uno snapshot con il solo schema 001 riceve area e promemoria senza perdere task', async () => {
    const SQL = await initSqlJs();
    const raw = new SQL.Database();
    raw.exec(fs.readFileSync('server/migrations/001_init.sql', 'utf8'));
    raw.exec("CREATE TABLE schema_migrations (name TEXT PRIMARY KEY, appliedAt TEXT NOT NULL); INSERT INTO schema_migrations VALUES ('001_init.sql', 'x');");
    raw.exec("INSERT INTO settings (id, updatedAt) VALUES (1, 'x'); INSERT INTO tasks (id, title, createdAt, updatedAt) VALUES ('t1', 'Vecchia task', 'x', 'x');");
    const db = wrapDatabase(raw);
    migrate(db);
    migrate(db); // idempotente
    expect(db.prepare('SELECT title, area, remindAt FROM tasks').all()).toEqual([{ title: 'Vecchia task', area: 'lavoro', remindAt: null }]);
    expect(db.prepare('SELECT name FROM schema_migrations ORDER BY name').all().map((r) => r.name)).toEqual(['001_init.sql', '002_area_promemoria.sql']);
  });
});
