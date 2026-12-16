import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AiHistoryQuery, AiMonitorQuery } from './ai.schema';
import { Prisma } from '@prisma/client';
import { resolveAiMonitorRange } from './ai-monitor';

type UsageRow = {
  group: 'summary' | 'model' | 'user' | 'time';
  model: string | null;
  userId: number | null;
  name: string | null;
  email: string | null;
  bucket: string | null;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  missingInputCalls: number;
  missingOutputCalls: number;
};

@Injectable()
export class AiRepository {
  constructor(private readonly prisma: PrismaService) {}

  async monitor(query: AiMonitorQuery) {
    const range = resolveAiMonitorRange(query);
    const rows = await this.prisma.$queryRaw<UsageRow[]>(Prisma.sql`
      WITH usage AS (
        SELECT c.model, v.user_id, u.name, u.email, c.input_tokens, c.output_tokens,
          date_trunc(${range.bucket}, c.created_at + interval '7 hours') AS bucket
        FROM ai_llm_calls c
        JOIN ai_conversations v ON v.id = c.conversation_id
        JOIN "User" u ON u.id = v.user_id
        WHERE c.created_at >= (${range.from}::timestamptz AT TIME ZONE 'UTC')
          AND c.created_at < (${range.to}::timestamptz AT TIME ZONE 'UTC')
          ${query.model ? Prisma.sql`AND c.model = ${query.model}` : Prisma.empty}
          ${query.userId ? Prisma.sql`AND v.user_id = ${query.userId}` : Prisma.empty}
      )
      SELECT CASE WHEN GROUPING(model) = 0 THEN 'model'
          WHEN GROUPING(user_id) = 0 THEN 'user'
          WHEN GROUPING(bucket) = 0 THEN 'time' ELSE 'summary' END AS "group",
        model, user_id AS "userId", name, email,
        to_char(bucket, 'YYYY-MM-DD"T"HH24:MI:SS') AS bucket,
        count(*)::int AS calls,
        coalesce(sum(input_tokens), 0)::float8 AS "inputTokens",
        coalesce(sum(output_tokens), 0)::float8 AS "outputTokens",
        (coalesce(sum(input_tokens), 0) + coalesce(sum(output_tokens), 0))::float8 AS "totalTokens",
        count(*) FILTER (WHERE input_tokens IS NULL)::int AS "missingInputCalls",
        count(*) FILTER (WHERE output_tokens IS NULL)::int AS "missingOutputCalls"
      FROM usage
      GROUP BY GROUPING SETS ((), (model), (user_id, name, email), (bucket))
    `);
    const metrics = (row: UsageRow) => ({
      calls: row.calls,
      inputTokens: row.inputTokens,
      outputTokens: row.outputTokens,
      totalTokens: row.totalTokens,
      missingInputCalls: row.missingInputCalls,
      missingOutputCalls: row.missingOutputCalls,
    });
    const ranked = (group: UsageRow['group']) =>
      rows
        .filter((row) => row.group === group)
        .sort(
          (a, b) =>
            b.totalTokens - a.totalTokens ||
            b.calls - a.calls ||
            (a.userId ?? 0) - (b.userId ?? 0) ||
            (a.model ?? '').localeCompare(b.model ?? ''),
        );
    return {
      period: query.period,
      timezone: 'Asia/Ho_Chi_Minh',
      from: range.from.toISOString(),
      toExclusive: range.to.toISOString(),
      filters: { model: query.model ?? null, userId: query.userId ?? null },
      summary: metrics(rows.find((row) => row.group === 'summary')!),
      byModel: ranked('model').map((row) => ({
        model: row.model,
        ...metrics(row),
      })),
      timeline: rows
        .filter((row) => row.group === 'time')
        .sort((a, b) => a.bucket!.localeCompare(b.bucket!))
        .map((row) => ({ date: `${row.bucket}+07:00`, ...metrics(row) })),
      topUsers: ranked('user')
        .slice(0, query.limit)
        .map((row) => ({
          userId: row.userId,
          name: row.name,
          email: row.email,
          ...metrics(row),
        })),
    };
  }

  async listConversations(
    userId: number,
    { page, limit, sortOrder = 'desc' }: AiHistoryQuery,
  ) {
    const where = { userId };
    const [items, totalItem] = await Promise.all([
      this.prisma.aiConversation.findMany({
        where,
        select: { id: true, title: true, createdAt: true, updatedAt: true },
        orderBy: [{ updatedAt: sortOrder }, { id: sortOrder }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.aiConversation.count({ where }),
    ]);
    return {
      items,
      meta: { page, limit, totalItem, totalPage: Math.ceil(totalItem / limit) },
    };
  }

  async listMessages(
    userId: number,
    conversationId: string,
    { page, limit, sortOrder = 'asc' }: AiHistoryQuery,
  ) {
    const conversation = await this.prisma.aiConversation.findFirst({
      where: { id: conversationId, userId },
      select: { id: true },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    const where = { conversationId, conversation: { userId } };
    const [items, totalItem] = await Promise.all([
      this.prisma.aiMessage.findMany({
        where,
        select: {
          id: true,
          conversationId: true,
          role: true,
          content: true,
          toolCalls: true,
          model: true,
          createdAt: true,
        },
        orderBy: [{ createdAt: sortOrder }, { id: sortOrder }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.aiMessage.count({ where }),
    ]);
    return {
      items: items.map(({ toolCalls, ...message }) => ({
        ...message,
        tool_calls: toolCalls,
      })),
      meta: { page, limit, totalItem, totalPage: Math.ceil(totalItem / limit) },
    };
  }
}
