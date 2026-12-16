import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import axios from 'axios';
import envConfig from '../../common/configs/validate-env';
import {
  AiChatRequest,
  AiChatRequestSchema,
  AiChatResponseSchema,
  AiHistoryQuery,
  AiMonitorQuery,
} from './ai.schema';
import { AiRepository } from './ai.repository';

@Injectable()
export class AiService {
  constructor(private readonly aiRepository: AiRepository) {}

  listConversations(userId: number, query: AiHistoryQuery) {
    return this.aiRepository.listConversations(userId, query);
  }

  listMessages(userId: number, conversationId: string, query: AiHistoryQuery) {
    return this.aiRepository.listMessages(userId, conversationId, query);
  }

  private readonly client = axios.create({
    baseURL: envConfig.AI_SERVICE_URL,
    timeout: 60_000,
    maxRedirects: 0,
  });

  async monitor(query: AiMonitorQuery) {
    const [health, usage] = await Promise.all([
      this.checkHealth(),
      this.aiRepository.monitor(query),
    ]);
    return { ...health, usage };
  }

  private async checkHealth() {
    const startedAt = performance.now();
    try {
      const { data } = await this.client.get('/health', { timeout: 5_000 });
      if (data?.status !== 'ok') {
        throw new Error('Unexpected AI health response');
      }
      return {
        status: 'up',
        latencyMs: Math.round(performance.now() - startedAt),
        checkedAt: new Date().toISOString(),
      };
    } catch {
      return {
        status: 'down',
        latencyMs: Math.round(performance.now() - startedAt),
        checkedAt: new Date().toISOString(),
        message: 'AI service is unavailable',
      };
    }
  }

  async chat(payload: AiChatRequest) {
    const parsed = AiChatRequestSchema.safeParse(payload);
    if (!parsed.success) {
      throw new BadRequestException('Invalid AI chat request');
    }

    try {
      const { data } = await this.client.post('/chat', parsed.data);
      return AiChatResponseSchema.parse(data);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
          throw new GatewayTimeoutException('AI service request timed out');
        }
        if (error.response?.status === 400) {
          throw new BadRequestException('AI service rejected the message');
        }
        if (error.response?.status === 404) {
          throw new NotFoundException('Conversation not found');
        }
        if (error.response?.status === 422) {
          throw new UnprocessableEntityException(
            'AI service rejected the chat request',
          );
        }
        if (error.response?.status === 503) {
          throw new ServiceUnavailableException(
            'AI service could not save the conversation',
          );
        }
      }
      throw new BadGatewayException('AI service request failed');
    }
  }
}
