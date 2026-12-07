import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getNextClassSession, classLocalDate, formatNextClassDate, buildClassCalendarLink } from '../shared/class-sessions.ts';

const monday = { day: 'Monday', startLocal: '09:00', endLocal: '10:00', timezone: 'America/New_York', effectiveDate: '2026-12-07', firstOccurrence: '2026-12-07' };
test('winter and summer sessions keep the approved Eastern clock time with date-appropriate UTC offsets', () => {
  const winter = getNextClassSession(monday, new Date('2026-12-06T23:00:00Z'));
  assert.equal(winter.start.toISOString(), '2026-12-07T14:00:00.000Z');
  assert.equal(winter.end.toISOString(), '2026-12-07T15:00:00.000Z');
  const summer = getNextClassSession(monday, new Date('2027-07-04T23:00:00Z'));
  assert.equal(summer.start.toISOString(), '2027-07-05T13:00:00.000Z');
  assert.equal(summer.end.toISOString(), '2027-07-05T14:00:00.000Z');
});
test('a class already started is next offered the following week, not earlier today', () => {
  assert.equal(getNextClassSession(monday, new Date('2026-12-07T13:59:59Z')).localDate, '2026-12-07');
  assert.equal(getNextClassSession(monday, new Date('2026-12-07T14:00:00Z')).localDate, '2026-12-14');
  assert.equal(getNextClassSession(monday, new Date('2026-12-07T14:30:00Z')).localDate, '2026-12-14');
});
test('effective and first-occurrence dates prevent backdating any of the seven weekdays', () => {
  const weekdays = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  for (const [index, day] of weekdays.entries()) {
    const date = `2026-12-${String(7 + index).padStart(2, '0')}`;
    const session = getNextClassSession({ ...monday, day, firstOccurrence: date }, new Date('2026-01-01T00:00:00Z'));
    assert.equal(session.localDate, date);
  }
  assert.equal(getNextClassSession({...monday, firstOccurrence:'2026-12-21'},new Date('2026-12-07T12:00:00Z')).localDate,'2026-12-21');
});
test('Eastern date boundaries and daylight-saving weekends do not use the browser time zone', () => {
  assert.equal(classLocalDate(new Date('2026-12-07T02:00:00Z')), '2026-12-06');
  assert.equal(getNextClassSession(monday, new Date('2027-03-14T00:00:00Z')).start.toISOString(), '2027-03-15T13:00:00.000Z');
  assert.equal(getNextClassSession(monday, new Date('2027-11-07T00:00:00Z')).start.toISOString(), '2027-11-08T14:00:00.000Z');
});
test('calendar exports preserve half-hour endings and link only to public registration', () => {
  const item = { ...monday, startLocal:'10:00',endLocal:'11:30',title:'Workshop',description:'Public learning description',registrationUrl:'https://www.eventbrite.com/e/example-tickets-1990222188140' };
  const link = new URL(buildClassCalendarLink(item,new Date('2026-12-06T12:00:00Z')));
  assert.equal(link.searchParams.get('dates'),'20261207T150000Z/20261207T163000Z');
  assert.equal(link.searchParams.get('ctz'),'America/New_York');
  assert.ok(link.searchParams.get('details').includes(item.registrationUrl));
  assert.match(link.searchParams.get('details'),/does not register you/);
  assert.equal(formatNextClassDate(item,new Date('2026-12-06T12:00:00Z')),'Dec 7');
});
test('legacy registration UI does not equate an iframe load or local cache with a ticket', () => {
  const source = readFileSync(new URL('../Agency_LandingPage/src/Components/Umbrella/ClassSearch.tsx',import.meta.url),'utf8');
  assert.doesNotMatch(source,/localStorage|onComplete|Registration Submitted|emerson_registrations|<iframe/);
  assert.match(source,/href=\{intakeHref\(item\.registrationUrl\)\}/);
  assert.match(source,/buildClassCalendarLink/);
});
