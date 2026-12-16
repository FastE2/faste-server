# AI monitor

`GET /api/ai/monitor` requires a Bearer token, the endpoint permission, and the ADMIN role.

| Query | Meaning | Default |
| --- | --- | --- |
| `period` | `day`, `week`, `month`, `year` | `month` |
| `date` | Calendar date (`YYYY-MM-DD`) inside the requested period | Today in Vietnam |
| `model` | Exact model name | All models |
| `userId` | Positive integer user ID | All users |
| `limit` | Number of top users, 1–100 | 10 |

Examples:

```text
/api/ai/monitor?period=day&date=2026-12-14
/api/ai/monitor?period=week&date=2026-12-14
/api/ai/monitor?period=month&date=2026-12-01&model=gemini-2.5-flash
/api/ai/monitor?period=year&date=2026-01-01&userId=42&limit=20
```

Periods use Asia/Ho_Chi_Minh (UTC+7); weeks start on Monday. `from` is inclusive and `toExclusive` is exclusive. Dates in the database are interpreted as UTC, matching AI service writes.

The existing response envelope contains this object in `data`:

- `status`, `latencyMs`, `checkedAt`: AI service health. A failed health check returns `status: "down"` and a generic `message`; HTTP 200 still includes usage when the database is available.
- `usage.period`, `timezone`, `from`, `toExclusive`, `filters`: resolved report scope.
- `usage.summary`: totals for the selected period and filters.
- `usage.byModel`: model names with usage, ordered by total tokens descending.
- `usage.timeline`: usage grouped by hour for a day, by day for a week/month, and by month for a year. Buckets without calls are omitted; dates include `+07:00`.
- `usage.topUsers`: user ID, name, email and usage, ranked by total tokens descending, then calls descending, then user ID ascending.

Every usage entry has `calls`, `inputTokens`, `outputTokens`, `totalTokens`, `missingInputCalls`, and `missingOutputCalls`. Totals sum only known values. Missing usage is counted separately; zero totals with missing calls do not mean the provider used zero tokens. Empty reports return zero totals and empty lists.

Usage comes from saved `ai_llm_calls`, including each LLM call during tool execution. It does not represent unsaved/failed calls or monetary billing, and no LLM request is made to build the report.
