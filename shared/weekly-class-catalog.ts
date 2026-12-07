import schedule from './weekly-class-schedule.v1.json';
import approvedCopy from './services-catalog.public.json';
import sundayCopy from './weekly-class-sunday-copy.v1.json';

export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const weeklyCatalogVersion = '2026-12-07.v1';
export const classTimeZone = 'America/New_York';

/** Local clock labels deliberately do not encode a fixed EST/EDT offset. */
export function formatClassTime(localTime: string) {
  const [hour, minute] = localTime.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}
export function classPriceLabel(price: number) {
  return price === 0 ? 'Free' : `$${price} USD`;
}

export const weeklyClasses = schedule.classes.map(item => {
  const id = `class-${item.classId}`;
  const copy = approvedCopy.classes.find(entry => entry.id === id) || sundayCopy.classes.find(entry => entry.id === id);
  return {
    ...item,
    id,
    description: copy?.description || '',
    audience: copy?.audience || '',
    learningOutcomes: copy?.learningOutcomes || '',
    disclaimer: copy?.disclaimer || '',
    format: copy?.format || 'Online via Google Meet',
    topic: copy?.topic || 'Professional development',
    ticketType: item.priceUsd === 0 ? 'Free General Admission' : item.priceUsd === 10 ? 'Low-Cost Workshop' : 'Low-Cost Intensive',
  };
});
export type WeeklyClass = typeof weeklyClasses[number];
export const weeklySchedule = weekdays.map(weekday => ({ weekday, classes: weeklyClasses.filter(item => item.weekday === weekday) }));

export function filterWeeklyClasses(query = '', weekday = '', price = '') {
  const search = query.trim().toLowerCase();
  return weeklyClasses.filter(item =>
    (!weekday || item.weekday === weekday) &&
    (!price || String(item.priceUsd) === price) &&
    `${item.title} ${item.weekday} ${item.description} ${item.audience} ${item.learningOutcomes} ${item.topic}`.toLowerCase().includes(search));
}
