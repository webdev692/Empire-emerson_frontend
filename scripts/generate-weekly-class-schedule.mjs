import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export function parseClassCsv(csv) {
  csv = csv.replace(/^\uFEFF/, '');
  const rows = []; let row = []; let field = ''; let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (char === '"') {
      if (quoted && csv[i + 1] === '"') { field += '"'; i++; } else quoted = !quoted;
    } else if (!quoted && (char === ',' || char === '\n')) {
      row.push(field.replace(/\r$/, '')); field = '';
      if (char === '\n') { if (row.some(Boolean)) rows.push(row); row = []; }
    } else field += char;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  const headers = rows.shift();
  return rows.map(values => Object.fromEntries(headers.map((key, index) => [key, values[index]])));
}

export function generateClassSchedule(csv) {
  return { schemaVersion: 1, catalogVersion: '2026-12-07.v1', classes: parseClassCsv(csv).map(row => ({
    classId: row.class_id, title: row.title, weekday: row.weekday,
    firstNewOccurrence: row.first_new_occurrence, startLocal: row.start_local, endLocal: row.end_local,
    durationMinutes: Number(row.duration_minutes), priceUsd: Number(row.price_usd),
    currency: row.currency, timezone: row.timezone, effectiveDate: row.effective_date,
    eventbriteId: row.eventbrite_id, eventbriteUrl: row.eventbrite_url,
  })) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const csv = await readFile(new URL('../shared/weekly-class-catalog.v1.csv', import.meta.url), 'utf8');
  await writeFile(new URL('../shared/weekly-class-schedule.v1.json', import.meta.url), JSON.stringify(generateClassSchedule(csv), null, 2) + '\n');
}
