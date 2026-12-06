import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createHash } from 'node:crypto';
import { generateClassSchedule } from './generate-weekly-class-schedule.mjs';

const classDataUrl = new URL(
  "../shared/class-catalog.ts",
  import.meta.url,
);
const empireClassDataUrl = new URL(
  "../Emerson_Empire/src/Components/data/classData.ts",
  import.meta.url,
);
const landingClassDataUrl = new URL(
  "../EPDG-Landing-Page/src/components/EPDG/classData.ts",
  import.meta.url,
);
const classSearchUrl = new URL(
  "../Emerson_Empire/src/Components/Umbrella/ClassSearch.tsx",
  import.meta.url,
);
const weeklyClassesUrl = new URL(
  "../EPDG-Landing-Page/src/components/EPDG/WeeklyClasses.tsx",
  import.meta.url,
);
const landingPageUrl = new URL(
  "../EPDG-Landing-Page/src/components/EPDG/LandingPage.tsx",
  import.meta.url,
);
const classesPageUrl = new URL(
  "../EPDG-Landing-Page/src/components/EPDG/ClassesPage.tsx",
  import.meta.url,
);

const [
  classData,
  empireClassData,
  landingClassData,
  classSearch,
  weeklyClasses,
  landingPage,
  classesPage,
] = await Promise.all([
  readFile(classDataUrl, "utf8"),
  readFile(empireClassDataUrl, "utf8"),
  readFile(landingClassDataUrl, "utf8"),
  readFile(classSearchUrl, "utf8"),
  readFile(weeklyClassesUrl, "utf8"),
  readFile(landingPageUrl, "utf8"),
  readFile(classesPageUrl, "utf8"),
]);

test("both public class experiences use the same reviewed catalog", () => {
  for (const entrypoint of [empireClassData, landingClassData]) {
    assert.match(entrypoint, /export \{ classes \} from "\.\.\/\.\.\/\.\.\/\.\.\/shared\/class-catalog"/);
    assert.match(entrypoint, /export type \{ ClassItem \} from "\.\.\/\.\.\/\.\.\/\.\.\/shared\/class-catalog"/);
  }
});

test('all 21 generated title/day/time/price/duration/URL records exactly match the approved CSV', async () => {
  const csv = await readFile(new URL('../shared/weekly-class-catalog.v1.csv', import.meta.url));
  assert.equal(createHash('sha256').update(csv.toString('utf8').replaceAll('\r\n', '\n')).digest('hex'), 'b9f1ca2624ec44e9817dbf17145b6c03c2d53cf91cda65ce7220839f94a4fe55', 'The founder-supplied v1 catalog must remain unchanged apart from checkout line endings');
  const data = JSON.parse(await readFile(new URL('../shared/weekly-class-schedule.v1.json', import.meta.url), 'utf8'));
  assert.deepEqual(data, generateClassSchedule(csv.toString('utf8')));
  const entries = data.classes;
  assert.equal(entries.length, 21);
  for (const field of ['classId', 'title', 'eventbriteId', 'eventbriteUrl']) assert.equal(new Set(entries.map(item => item[field])).size, 21, field);
  for (const [price, minutes] of [[0, 60], [10, 90], [20, 120]]) {
    const tier = entries.filter(item => item.priceUsd === price);
    assert.equal(tier.length, 7);
    assert.ok(tier.every(item => item.durationMinutes === minutes));
  }
  for (const [dayIndex, weekday] of ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].entries()) {
    const day = entries.filter(item => item.weekday === weekday);
    assert.equal(day.length, 3);
    const hours = dayIndex === 0 ? [['09:00','10:00'],['10:00','11:30'],['12:00','14:00']] : dayIndex < 5 ? [['06:00','07:00'],['07:00','08:30'],['09:00','11:00']] : [['15:00','16:00'],['16:00','17:30'],['18:00','20:00']];
    assert.deepEqual(day.map(item => [item.startLocal, item.endLocal]), hours);
    assert.deepEqual(day.map(item => item.priceUsd), [0, 10, 20]);
  }
  for (const item of entries) {
    const minutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
    assert.equal(minutes(item.endLocal) - minutes(item.startLocal), item.durationMinutes);
    assert.equal(item.timezone, 'America/New_York');
    assert.equal(item.effectiveDate, '2026-12-07');
    assert.equal(item.currency, 'USD');
    assert.ok(item.eventbriteUrl.endsWith(`-tickets-${item.eventbriteId}`));
  }
});

test("the schedule remains Monday through Sunday with three tiers per day", () => {
  const entries = [
    ...classData.matchAll(
      /makeClass\(\s*\d+,\s*'(free|workshop|intensive)',\s*'(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)'/g,
    ),
  ].map((match) => ({ tier: match[1], day: match[2] }));

  assert.equal(entries.length, 21, "the schedule must contain exactly 21 classes");

  for (const day of [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ]) {
    assert.deepEqual(
      entries.filter((entry) => entry.day === day).map((entry) => entry.tier),
      ["free", "workshop", "intensive"],
      `${day} must retain the free, workshop, and intensive sequence`,
    );
  }
});

test("local paid-class UIs retain a fee-waiver path without a document-upload field", () => {
  assert.match(classSearch, /const isPaid = item\.price > 0/);
  assert.match(classSearch, /\{isPaid && \(\s*<a[\s\S]*?href=\{FEE_WAIVER_URL\}/);

  const paidGateStart = weeklyClasses.indexOf("{classItem.price > 0 && (");
  const paidGateEnd = weeklyClasses.indexOf("\n                  )}", paidGateStart);
  assert.notEqual(paidGateStart, -1, "the active EPDG paid-class gate must exist");
  assert.notEqual(paidGateEnd, -1, "the active EPDG paid-class gate must close locally");
  const paidGate = weeklyClasses.slice(paidGateStart, paidGateEnd);
  assert.match(paidGate, /<button[\s\S]*?openForm\(FORM_FEE_WAIVER,[\s\S]*?<\/button>/);
  assert.doesNotMatch(paidGate, /FORM_CLASSES/);

  assert.match(
    classSearch,
    /does not ask for sensitive documents/,
    "the Empire privacy assurance must remain visible",
  );
  assert.match(
    weeklyClasses,
    /does not ask for sensitive\s+documents/,
    "the EPDG landing privacy assurance must remain visible",
  );
  assert.doesNotMatch(classSearch, /type=["']file["']/i);
  assert.doesNotMatch(weeklyClasses, /type=["']file["']/i);
});

test("EPDG landing and classes routes retain their main landmark and skip link", async () => {
  for (const page of [landingPage, classesPage]) {
    assert.match(page, /<main id="main-content">/);
  }
  const [shell, publicShell] = await Promise.all([
    readFile(new URL('../EPDG-Landing-Page/src/App.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../shared/PublicDesignSystem.tsx', import.meta.url), 'utf8'),
  ]);
  assert.match(shell, /<PublicWebsite entity="EPDG" pages=\{publicPages\}/);
  assert.match(publicShell, /href="#main-content"/);
  assert.match(publicShell, /const Content = hasMain \? 'div' : 'main'/);
  assert.match(publicShell, /id=\{hasMain \? undefined : 'main-content'\}/);
  assert.match(publicShell, /tabIndex=\{hasMain \? undefined : -1\}/);
  assert.match(weeklyClasses, /<h1[\s\S]*?id="classes-title"/);
});
