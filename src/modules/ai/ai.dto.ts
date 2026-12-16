import { createZodDto } from 'nestjs-zod';
import {
  AiChatBodySchema,
  AiConversationParamsSchema,
  AiHistoryQuerySchema,
  AiMonitorQuerySchema,
} from './ai.schema';

export class AiMonitorQueryDTO extends createZodDto(AiMonitorQuerySchema) {}

export class AiHistoryQueryDTO extends createZodDto(AiHistoryQuerySchema) {}
export class AiConversationParamsDTO extends createZodDto(
  AiConversationParamsSchema,
) {}

export class AiChatBodyDTO extends createZodDto(AiChatBodySchema) {}
