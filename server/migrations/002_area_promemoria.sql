-- Area (lavoro/personale) e promemoria sulle task
ALTER TABLE tasks ADD COLUMN area TEXT NOT NULL DEFAULT 'lavoro';
ALTER TABLE tasks ADD COLUMN remindAt TEXT;
ALTER TABLE recurring_templates ADD COLUMN area TEXT NOT NULL DEFAULT 'lavoro';
