import { NotFoundException } from '@nestjs/common';
import { AiRepository } from './ai.repository';
import { AiConversationParamsDTO, AiHistoryQueryDTO } from './ai.dto';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';

jest.mock('../../common/configs/validate-env', () => ({
  __esModule: true,
  default: { AI_SERVICE_URL: 'http://localhost:8000' },
}));

describe('AI conversation history', () => {
  const id = 'a7f30edc-1a38-44ba-a71c-bb6bbf475ee2';
  const prisma = {
    aiConversation: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    aiMessage: { findMany: jest.fn(), count: jest.fn() },
  };
  const repository = new AiRepository(prisma as any);
  const service = new AiService(repository);
  const controller = new AiController(service);

  beforeEach(() => jest.resetAllMocks());

  it('lists only the authenticated user conversations with pagination', async () => {
    prisma.aiConversation.findMany.mockResolvedValue([{ id, title: 'Hi' }]);
    prisma.aiConversation.count.mockResolvedValue(12);
    const result = await controller.listConversations(42, {
      page: 2,
      limit: 10,
    });
    expect(prisma.aiConversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 42 },
        skip: 10,
        take: 10,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(prisma.aiConversation.count).toHaveBeenCalledWith({
      where: { userId: 42 },
    });
    expect(result).toEqual({
      items: [{ id, title: 'Hi' }],
      meta: { page: 2, limit: 10, totalItem: 12, totalPage: 2 },
    });
  });

  it('returns 404 for missing or another user conversation without fetching messages', async () => {
    prisma.aiConversation.findFirst.mockResolvedValue(null);
    await expect(
      controller.listMessages(42, { id }, { page: 1, limit: 10 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.aiConversation.findFirst).toHaveBeenCalledWith({
      where: { id, userId: 42 },
      select: { id: true },
    });
    expect(prisma.aiMessage.findMany).not.toHaveBeenCalled();
    expect(prisma.aiMessage.count).not.toHaveBeenCalled();
  });

  it('paginates messages in chronological order and scopes both queries to their owner', async () => {
    prisma.aiConversation.findFirst.mockResolvedValue({ id });
    prisma.aiMessage.findMany.mockResolvedValue([
      { role: 'user', content: 'Hi', toolCalls: [] },
    ]);
    prisma.aiMessage.count.mockResolvedValue(3);
    const result = await controller.listMessages(
      42,
      { id },
      { page: 2, limit: 2 },
    );
    const where = { conversationId: id, conversation: { userId: 42 } };
    expect(prisma.aiMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where,
        skip: 2,
        take: 2,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    );
    expect(prisma.aiMessage.count).toHaveBeenCalledWith({ where });
    expect(result.meta).toEqual({
      page: 2,
      limit: 2,
      totalItem: 3,
      totalPage: 2,
    });
    expect(result.items).toEqual([
      { role: 'user', content: 'Hi', tool_calls: [] },
    ]);
  });

  it('returns saved product images, shop and SKUs when history is reloaded', async () => {
    const toolCalls = [
      {
        name: 'search_product',
        args: { query: 'tai nghe' },
        result: {
          success: true,
          data: {
            products: [
              {
                id: 1,
                name: 'Tai nghe',
                images: ['https://example.com/product.jpg'],
                shop: {
                  id: 2,
                  name: 'Shop',
                  logo: 'https://example.com/shop.jpg',
                },
                skus: [
                  {
                    id: 3,
                    sku_code: 'SKU-3',
                    price: 100,
                    image: 'https://example.com/sku.jpg',
                    attributes: { color: 'black' },
                  },
                ],
              },
            ],
          },
        },
      },
    ];
    prisma.aiConversation.findFirst.mockResolvedValue({ id });
    prisma.aiMessage.findMany.mockResolvedValue([
      { id: 'message', role: 'assistant', content: 'Tai nghe', toolCalls },
    ]);
    prisma.aiMessage.count.mockResolvedValue(1);
    const result = await controller.listMessages(
      42,
      { id },
      { page: 1, limit: 10 },
    );
    expect(prisma.aiMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({ toolCalls: true }),
      }),
    );
    expect(result.items).toEqual([
      {
        id: 'message',
        role: 'assistant',
        content: 'Tai nghe',
        tool_calls: toolCalls,
      },
    ]);
  });

  it('returns an empty page when no conversations exist', async () => {
    prisma.aiConversation.findMany.mockResolvedValue([]);
    prisma.aiConversation.count.mockResolvedValue(0);
    await expect(
      repository.listConversations(42, { page: 1, limit: 10 }),
    ).resolves.toEqual({
      items: [],
      meta: { page: 1, limit: 10, totalItem: 0, totalPage: 0 },
    });
  });

  it('validates pagination, rejects user ID overrides and invalid UUIDs', () => {
    expect(AiHistoryQueryDTO.schema.parse({ page: '2', limit: '20' })).toEqual({
      page: 2,
      limit: 20,
    });
    expect(AiHistoryQueryDTO.schema.parse({})).toEqual({ page: 1, limit: 10 });
    for (const input of [
      { page: 0 },
      { limit: 101 },
      { limit: 1.5 },
      { userId: 99 },
    ]) {
      expect(AiHistoryQueryDTO.schema.safeParse(input).success).toBe(false);
    }
    expect(
      AiConversationParamsDTO.schema.safeParse({ id: 'invalid' }).success,
    ).toBe(false);
  });
});
