// Verifica telefono + area + promemoria sulla build Artifact (runtime claude.ai simulato).
// Uso: npm run build:artifact && CHROMIUM_PATH=… node e2e/mobile-smoke.mjs
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';

const src = fs.readFileSync('e2e/artifact-smoke.mjs', 'utf8');
const MOCK = src.match(/const MOCK = `([\s\S]*?)`;/)[1].replace("downloads: { save: async ({ filename }) => { window.__saved = filename; return 'saved'; } },", "downloads: { save: async ({ filename, data }) => { window.__saved = filename; window.__savedData = typeof data === 'string' ? data : await data.text(); return 'saved'; } },");
const pageHtml = fs.readFileSync('dist-artifact/work-center.html', 'utf8');
const html = `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">${MOCK}</head><body style="margin:0">${pageHtml}</body></html>`;
const server = http
  .createServer((q, r) => {
    const f = q.url.split('?')[0].slice(1);
    if (f === 'app.js' || f === 'app.css') {
      r.setHeader('content-type', f.endsWith('js') ? 'text/javascript' : 'text/css');
      return r.end(fs.readFileSync(`dist-artifact/${f}`));
    }
    r.setHeader('content-type', 'text/html');
    r.end(html);
  })
  .listen(0);
const url = `http://localhost:${server.address().port}/`;
const OUT = 'e2e/screens';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const errors = [];
const ok = (c, m) => {
  if (!c) throw new Error('FALLITO: ' + m);
  console.log('✓ ' + m);
};
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const toast = (t) => page.locator('.toast', { hasText: t }).last().waitFor();

await page.goto(url);
await page.getByText('Buongiorno, Matteo.').waitFor({ timeout: 20000 });
ok(await page.locator('.bottom-nav').isVisible(), 'barra inferiore visibile su telefono');
ok(!(await page.locator('.topbar .btn-primary').isVisible()), 'pulsante in alto nascosto: si usa il + in basso');

// 1. Inserimento rapido dal +
await page.getByLabel('Nuova task veloce').tap();
await page.getByPlaceholder('Cosa devi fare?').fill('Comprare il regalo per Giulia');
await page.locator('.quick .area-pick button', { hasText: 'Personale' }).tap();
await page.locator('.quick .chip', { hasText: 'Oggi' }).tap();
await page.screenshot({ path: `${OUT}/m1-quick-add.png` });
await page.getByRole('button', { name: 'Salva', exact: true }).tap();
await toast('Task personale creata');
ok(true, 'task personale creata dal +');

// 2. Lista a una mano, niente Kanban
await page.locator('.bottom-nav button', { hasText: 'Task' }).tap();
await page.locator('.mrow', { hasText: 'Comprare il regalo' }).waitFor();
ok((await page.locator('.kanban').count()) === 0, 'su telefono niente Kanban né trascinamento');
ok(await page.locator('.mrow.area-personale', { hasText: 'Comprare il regalo' }).isVisible(), 'riga personale con stile dedicato');
await page.screenshot({ path: `${OUT}/m2-list.png` });
await page.locator('.mrow', { hasText: 'Comprare il regalo' }).getByLabel('Segna come completata').tap();
await toast('Task completata');
await page.locator('.mgroup-toggle').tap();
ok(await page.locator('.mrow.done', { hasText: 'Comprare il regalo' }).isVisible(), 'completata con un tocco, finisce in «Completate»');
await page.locator('.mrow', { hasText: 'Creazione banner' }).locator('select').selectOption('In revisione');
await toast('Stato: In revisione');
ok(true, 'cambio stato dalla pillola senza trascinare');

// 3. Filtro area
await page.locator('.mobile-tools .area-switch button', { hasText: 'Personale' }).tap();
ok((await page.locator('.mrow.area-lavoro').count()) === 0, 'filtro Personale nasconde il lavoro');
await page.locator('.mobile-tools .area-switch button', { hasText: 'Tutte' }).tap();

// 4. Link diretto per il tasto Azione
await page.goto(url + '#nuova-lavoro');
await page.getByPlaceholder('Cosa devi fare?').waitFor({ timeout: 20000 });
ok(await page.locator('.quick .area-pick button.active', { hasText: 'Lavoro' }).isVisible(), 'link #nuova-lavoro apre la scheda rapida già su Lavoro');
await page.keyboard.press('Escape');

// 5. Promemoria scaduto → striscia in dashboard + toast
await page.getByLabel('Nuova task veloce').tap();
await page.getByPlaceholder('Cosa devi fare?').fill('Chiamare tipografia');
await page.getByRole('button', { name: 'Tutti i dettagli' }).tap();
const past = new Date(Date.now() - 5 * 60000);
const p2 = (n) => String(n).padStart(2, '0');
await page.locator('input[type=datetime-local]').fill(`${past.getFullYear()}-${p2(past.getMonth() + 1)}-${p2(past.getDate())}T${p2(past.getHours())}:${p2(past.getMinutes())}`);
await page.getByRole('button', { name: 'Crea task' }).tap();
await toast('Promemoria: Chiamare tipografia');
ok(true, 'toast del promemoria scattato');
await page.locator('.bottom-nav button', { hasText: 'Home' }).tap();
await page.locator('.reminders', { hasText: 'Chiamare tipografia' }).waitFor();
ok(true, 'striscia promemoria in dashboard');
await page.screenshot({ path: `${OUT}/m3-dashboard.png`, fullPage: true });

// 6. Evento calendario con avviso
await page.locator('.reminder-title', { hasText: 'Chiamare tipografia' }).tap();
await page.getByRole('button', { name: 'Aggiungi al calendario' }).tap();
await page.waitForFunction(() => window.__saved);
const ics = await page.evaluate(() => window.__savedData);
ok(/BEGIN:VALARM/.test(ics) && /SUMMARY:Chiamare tipografia/.test(ics) && /\.ics$/.test(await page.evaluate(() => window.__saved)), 'file .ics con allarme');
await page.keyboard.press('Escape');
await page.locator('.reminder', { hasText: 'Chiamare tipografia' }).getByRole('button', { name: /gestito/ }).tap();
await toast('Promemoria archiviato');
ok((await page.locator('.reminders').count()) === 0, 'promemoria segnato come fatto');

// 7. Desktop: card personale distinta nel Kanban
const desk = page;
await desk.setViewportSize({ width: 1440, height: 900 });

await desk.goto(url);
await desk.getByText('Buongiorno, Matteo.').waitFor({ timeout: 20000 });
await desk.screenshot({ path: `${OUT}/d1-dashboard.png` });
await desk.locator('.nav button', { hasText: 'Le mie task' }).click();
await desk.locator('.tcard.area-personale').first().waitFor();
ok(await desk.locator('.tcard.area-personale .area-icon').first().isVisible(), 'Kanban: card personali con icona e banda blu');
ok(!(await desk.locator('.bottom-nav').isVisible()), 'desktop senza barra inferiore');
await desk.screenshot({ path: `${OUT}/d2-kanban.png` });

await browser.close();
server.close();
if (errors.length) {
  console.log(errors.join('\n'));
  process.exit(1);
}
console.log('Telefono, aree e promemoria verificati.');
