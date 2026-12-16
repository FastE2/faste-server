import { z } from 'zod';
import { PaginationQuerySchema } from '../../common/schemas/request.schema';

export const AiHistoryQuerySchema = PaginationQuerySchema.pick({
  page: true,
  limit: true,
})
  .extend({ limit: z.coerce.number().int().positive().max(100).default(10) })
  .extend({ sortOrder: z.enum(['asc', 'desc']).optional() })
  .strict();

export const AiConversationParamsSchema = z.object({ id: z.string().uuid() });
export type AiHistoryQuery = z.infer<typeof AiHistoryQuerySchema>;

export const AiMonitorQuerySchema = z
  .object({
    period: z.enum(['day', 'week', 'month', 'year']).default('month'),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine((value) => {
        const date = new Date(`${value}T00:00:00Z`);
        return (
          !Number.isNaN(date.getTime()) &&
          date.toISOString().slice(0, 10) === value
        );
      }, 'Invalid calendar date')
      .optional(),
    model: z.string().trim().min(1).max(100).optional(),
    userId: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).default(10),
  })
  .strict();
export type AiMonitorQuery = z.infer<typeof AiMonitorQuerySchema>;

const AiChatFieldsSchema = z.object({
  user_id: z.number().int().positive(),
  conversation_id: z.string().uuid().nullish(),
  command: z.enum(['', '/help', '/search-product', '/my-orders']).default(''),
  message: z.string().trim(),
  context: z
    .object({
      locale: z.string().default('en'),
      current: z.string().default('USD'),
    })
    .default({}),
});

const hasChatMessage = (body: { command: string; message: string }) =>
  body.command === '/help' ||
  body.command === '/my-orders' ||
  body.message.length > 0;
const messageRequired = { message: 'Message is required', path: ['message'] };

export const AiChatRequestSchema = AiChatFieldsSchema.refine(
  hasChatMessage,
  messageRequired,
);
export const AiChatBodySchema = AiChatFieldsSchema.omit({ user_id: true })
  .strict()
  .refine(hasChatMessage, messageRequired);

export const AiChatResponseSchema = z.object({
  conversation_id: z.string().uuid(),
  message: z.string(),
  context: z.object({ locale: z.string(), current: z.string() }),
  tool_calls: z.array(z.record(z.unknown())).default([]),
  status: z.enum(['success', 'error']).default('success'),
});

export type AiChatRequest = z.input<typeof AiChatRequestSchema>;
