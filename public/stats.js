const dayLabel = new Intl.DateTimeFormat('ru-RU', {day:'2-digit', month:'2-digit'});
const dayKey = date => [date.getFullYear(), date.getMonth(), date.getDate()].join('-');
export function stats(events, now = new Date()) {
  const easy = events.filter(event => event.rating === 'easy').length;
  const daily = new Map();
  for (const event of events) {
    const date = dayKey(new Date(event.at));
    daily.set(date, (daily.get(date) ?? 0) + 1);
  }
  const days = Array.from({length: 7}, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + index - 6);
    return {label: dayLabel.format(date), total: daily.get(dayKey(date)) ?? 0};
  });
  return {total: events.length, easy, share: events.length ? Math.round(easy * 100 / events.length) : null,
    sessions: new Set(events.map(event => event.sessionId)).size, days};
}
