import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from '../Emerson_Empire/node_modules/vite/dist/node/index.js';

test('runtime catalog preserves approved copy, includes Sunday and supports combined search/day/price filters', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom' });
  try {
    const catalog = await server.ssrLoadModule('/shared/weekly-class-catalog.ts');
    const legacy = await server.ssrLoadModule('/shared/class-catalog.ts');
    assert.equal(catalog.filterWeeklyClasses().length, 21);
    assert.equal(catalog.filterWeeklyClasses('', 'Sunday').length, 3);
    assert.equal(catalog.filterWeeklyClasses('', '', '0').length, 7);
    assert.equal(catalog.filterWeeklyClasses('', '', '10').length, 7);
    assert.equal(catalog.filterWeeklyClasses('', '', '20').length, 7);
    assert.deepEqual(catalog.filterWeeklyClasses('LEADERSHIP', 'Sunday', '10').map(item => item.id), ['class-20']);
    assert.deepEqual(catalog.filterWeeklyClasses('portfolio', 'Sunday', '20').map(item => item.id), ['class-21']);
    assert.equal(catalog.filterWeeklyClasses('portfolio', 'Monday', '20').length, 0);
    assert.equal(catalog.filterWeeklyClasses('not-a-real-class').length, 0);
    const original = JSON.parse(await readFile(new URL('../shared/services-catalog.public.json', import.meta.url), 'utf8'));
    for (const item of catalog.weeklyClasses) {
      assert.ok(item.description && item.audience && item.learningOutcomes && item.disclaimer, item.id);
      const prior = original.classes.find(entry => entry.id === item.id);
      if (prior) for (const field of ['description','audience','learningOutcomes','disclaimer']) assert.equal(item[field], prior[field]);
      const oldUi = legacy.classes.find(entry => entry.id === Number(item.classId));
      assert.equal(oldUi.registrationUrl, item.eventbriteUrl);
      assert.equal(oldUi.price, item.priceUsd);
      assert.equal(oldUi.durationMinutes, item.durationMinutes);
      assert.equal(oldUi.time, `${catalog.formatClassTime(item.startLocal)}–${catalog.formatClassTime(item.endLocal)} ET`);
    }
  } finally { await server.close(); }
});
