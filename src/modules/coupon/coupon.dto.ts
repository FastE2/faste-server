import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { PaginationQuerySchema } from 'src/common/schemas/request.schema';

export const CreateCouponBodySchema = z
  .object({
    code: z.string().min(1).max(50),
    totalQuantity: z.coerce.number().int().positive(),
    perUserLimit: z.coerce.number().int().positive().default(1),
    minOrderValue: z.coerce.number().min(0).default(0),
    isActive: z.boolean().default(true),
    valueType: z.enum(['PERCENTAGE', 'FIXED']).default('PERCENTAGE'),
    value: z.coerce.number().positive(),
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
  })
  .strict();

export const UpdateCouponBodySchema = CreateCouponBodySchema.partial();

export class CouponQueryDTO extends createZodDto(PaginationQuerySchema) {}
export class CreateCouponBodyDTO extends createZodDto(CreateCouponBodySchema) {}
export class UpdateCouponBodyDTO extends createZodDto(UpdateCouponBodySchema) {}
