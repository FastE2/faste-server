import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { PaginationQuerySchema } from 'src/common/schemas/request.schema';

export const SendNotificationBodySchema = z
  .object({
    userId: z.coerce.number().int().positive().optional(),
    type: z.enum(['SYSTEM', 'MARKETING', 'ORDER_UPDATE']).default('SYSTEM'),
    title: z.string().min(1).max(300),
    content: z.string().min(1),
    link: z.string().default('/'),
  })
  .strict();

export const NotificationQuerySchema = PaginationQuerySchema.extend({
  all: z.coerce.boolean().optional(),
});

export class NotificationQueryDTO extends createZodDto(
  NotificationQuerySchema,
) {}
export class SendNotificationBodyDTO extends createZodDto(
  SendNotificationBodySchema,
) {}
