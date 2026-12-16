import { AiMonitorQuerySchema } from './ai.schema';
import { resolveAiMonitorRange } from './ai-monitor';

describe('AI monitor time filters', () => {
  it.each([
    [
      'day',
      '2024-02-29',
      '2024-02-28T17:00:00.000Z',
      '2024-02-29T17:00:00.000Z',
      'hour',
    ],
    [
      'week',
      '2026-01-01',
      '2025-12-28T17:00:00.000Z',
      '2026-01-04T17:00:00.000Z',
      'day',
    ],
    [
      'week',
      '2026-12-13',
      '2026-12-06T17:00:00.000Z',
      '2026-12-13T17:00:00.000Z',
      'day',
    ],
    [
      'month',
      '2024-02-15',
      '2024-01-31T17:00:00.000Z',
      '2024-02-29T17:00:00.000Z',
      'day',
    ],
    [
      'year',
      '2026-12-14',
      '2025-12-31T17:00:00.000Z',
      '2026-12-31T17:00:00.000Z',
      'month',
    ],
  ])(
    'resolves %s containing %s in Vietnam time',
    (period, date, from, to, bucket) => {
      const range = resolveAiMonitorRange(
        AiMonitorQuerySchema.parse({ period, date }),
      );
      expect(range.from.toISOString()).toBe(from);
      expect(range.to.toISOString()).toBe(to);
      expect(range.bucket).toBe(bucket);
    },
  );

  it('uses the current Vietnam date when UTC is still the previous day', () => {
    const range = resolveAiMonitorRange(
      AiMonitorQuerySchema.parse({ period: 'day' }),
      new Date('2026-12-13T18:00:00Z'),
    );
    expect(range.from.toISOString()).toBe('2026-12-13T17:00:00.000Z');
  });

  it('validates dates, model, user and limits', () => {
    expect(AiMonitorQuerySchema.parse({})).toEqual({
      period: 'month',
      limit: 10,
    });
    expect(AiMonitorQuerySchema.parse({ userId: '42', limit: '5' })).toEqual({
      period: 'month',
      userId: 42,
      limit: 5,
    });
    for (const query of [
      { date: '2026-02-30' },
      { date: '2026-13-01' },
      { period: 'all' },
      { userId: 0 },
      { limit: 101 },
      { model: ' ' },
    ]) {
      expect(AiMonitorQuerySchema.safeParse(query).success).toBe(false);
    }
  });
});
