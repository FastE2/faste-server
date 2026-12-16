import { AiMonitorQuery } from './ai.schema';

export function resolveAiMonitorRange(query: AiMonitorQuery, now = new Date()) {
  const offset = 7 * 60 * 60 * 1000;
  const date =
    query.date ?? new Date(now.getTime() + offset).toISOString().slice(0, 10);
  const start = new Date(`${date}T00:00:00Z`);
  if (query.period === 'week')
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  if (query.period === 'month') start.setUTCDate(1);
  if (query.period === 'year') start.setUTCMonth(0, 1);
  const end = new Date(start);
  if (query.period === 'year') end.setUTCFullYear(end.getUTCFullYear() + 1);
  else if (query.period === 'month') end.setUTCMonth(end.getUTCMonth() + 1);
  else end.setUTCDate(end.getUTCDate() + (query.period === 'week' ? 7 : 1));
  return {
    from: new Date(start.getTime() - offset),
    to: new Date(end.getTime() - offset),
    bucket:
      query.period === 'day'
        ? 'hour'
        : query.period === 'year'
          ? 'month'
          : 'day',
  };
}
