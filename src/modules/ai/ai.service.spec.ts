import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  ForbiddenException,
  ServiceUnavailableException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import axios from 'axios';
import { AiService } from './ai.service';
import { AiController } from './ai.controller';
import { AiChatBodyDTO, AiMonitorQueryDTO } from './ai.dto';

jest.mock('../../common/configs/validate-env', () => ({
  __esModule: true,
  default: { AI_SERVICE_URL: 'http://localhost:8000' },
}));

describe('AI REST integration', () => {
  const post = jest.fn();
  const get = jest.fn();
  const monitor = jest.fn();
  const monitorQuery = AiMonitorQueryDTO.schema.parse({});
  let service: AiService;

  beforeEach(() => {
    post.mockReset();
    get.mockReset();
    monitor.mockReset().mockResolvedValue({ summary: { totalTokens: 123 } });
    jest.spyOn(axios, 'create').mockReturnValue({ post, get } as any);
    service = new AiService({ monitor } as any);
  });

  afterEach(() => jest.restoreAllMocks());

  it('allows admin to monitor service health and latency', async () => {
    get.mockResolvedValue({ data: { status: 'ok' } });
    const result = await new AiController(service).monitor(
      'ADMIN',
      monitorQuery,
    );
    expect(result).toEqual({
      status: 'up',
      latencyMs: expect.any(Number),
      checkedAt: expect.any(String),
      usage: { summary: { totalTokens: 123 } },
    });
    expect(get).toHaveBeenCalledWith('/health', { timeout: 5_000 });
    expect(monitor).toHaveBeenCalledWith(monitorQuery);
  });

  it.each(['CLIENT', 'SELLER', undefined])(
    'denies monitoring for role %s',
    (role) => {
      expect(() =>
        new AiController(service).monitor(role as string, monitorQuery),
      ).toThrow(ForbiddenException);
      expect(get).not.toHaveBeenCalled();
      expect(monitor).not.toHaveBeenCalled();
    },
  );

  it.each([
    { data: { status: 'unhealthy' } },
    { data: '<html>proxy error</html>' },
  ])('reports unhealthy responses as unavailable', async (response) => {
    get.mockResolvedValue(response);
    await expect(service.monitor(monitorQuery)).resolves.toEqual(
      expect.objectContaining({
        status: 'down',
        usage: { summary: { totalTokens: 123 } },
      }),
    );
  });

  it('reports connection failures without exposing upstream details', async () => {
    get.mockRejectedValue(new Error('secret upstream details'));
    await expect(service.monitor(monitorQuery)).resolves.toEqual({
      status: 'down',
      latencyMs: expect.any(Number),
      checkedAt: expect.any(String),
      message: 'AI service is unavailable',
      usage: { summary: { totalTokens: 123 } },
    });
  });

  it('sends authenticated user ID and context defaults to /chat', async () => {
    const response = {
      conversation_id: 'a7f30edc-1a38-44ba-a71c-bb6bbf475ee2',
      message: 'Hello',
      context: { locale: 'en', current: 'USD' },
      tool_calls: [],
      status: 'success',
    };
    post.mockResolvedValue({ data: response });
    const controller = new AiController(service);
    await expect(
      controller.chat({ message: ' Hi ' } as AiChatBodyDTO, 42),
    ).resolves.toEqual(response);
    expect(post).toHaveBeenCalledWith('/chat', {
      user_id: 42,
      command: '',
      message: 'Hi',
      context: { locale: 'en', current: 'USD' },
    });
  });

  it('rejects impersonation and empty messages', async () => {
    expect(
      AiChatBodyDTO.schema.safeParse({ user_id: 99, message: 'Hi' }).success,
    ).toBe(false);
    await expect(
      service.chat({ user_id: 42, message: ' ' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(post).not.toHaveBeenCalled();
  });

  it.each([
    ['/help', '', 'help'],
    ['/search-product', 'Tôi muốn tìm tai nghe dưới 600k', 'search_product'],
    ['/my-orders', '', 'get_my_orders'],
  ])(
    'forwards direct command %s with conversation and authenticated user',
    async (command, message, toolName) => {
      const body = AiChatBodyDTO.schema.parse({
        command,
        message,
        conversation_id: 'a7f30edc-1a38-44ba-a71c-bb6bbf475ee2',
      });
      const response = {
        conversation_id: body.conversation_id,
        message: 'Tool result',
        context: body.context,
        tool_calls: [
          {
            name: toolName,
            args: {},
            result: { success: true, data: {} },
          },
        ],
        status: 'success',
      };
      post.mockResolvedValue({ data: response });
      await expect(new AiController(service).chat(body, 42)).resolves.toEqual(
        response,
      );
      expect(post).toHaveBeenCalledWith('/chat', { ...body, user_id: 42 });
    },
  );

  it('preserves order tool results and uses token identity even if a caller supplies another user ID', async () => {
    const body = {
      command: '/my-orders',
      message: '',
      user_id: 99,
    };
    expect(AiChatBodyDTO.schema.safeParse(body).success).toBe(false);
    const response = {
      conversation_id: 'a7f30edc-1a38-44ba-a71c-bb6bbf475ee2',
      message: 'Đơn #123 — PENDING — COD',
      context: { locale: 'vi', current: 'VND' },
      status: 'success',
      tool_calls: [
        {
          name: 'get_my_orders',
          args: {},
          result: {
            success: true,
            data: {
              orders: [
                {
                  id: 123,
                  status: 'PENDING',
                  payment_method: 'COD',
                  created_at: '2026-12-14T00:00:00',
                },
              ],
            },
          },
        },
      ],
    };
    post.mockResolvedValue({ data: response });
    await expect(
      new AiController(service).chat(body as any, 42),
    ).resolves.toEqual(response);
    expect(post).toHaveBeenCalledWith(
      '/chat',
      expect.objectContaining({ command: '/my-orders', user_id: 42 }),
    );
  });

  it.each([
    { command: '/unknown', message: 'Hi' },
    { command: null, message: 'Hi' },
    { command: '/search-product', message: '  ' },
    { command: '', message: '' },
  ])('rejects invalid commands or missing search/chat text', async (body) => {
    expect(AiChatBodyDTO.schema.safeParse(body).success).toBe(false);
    await expect(
      service.chat({ ...body, user_id: 42 } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(post).not.toHaveBeenCalled();
  });

  it('preserves tool error status and details in a successful HTTP response', async () => {
    const body = AiChatBodyDTO.schema.parse({
      command: '/search-product',
      message: 'x'.repeat(101),
    });
    const response = {
      conversation_id: 'a7f30edc-1a38-44ba-a71c-bb6bbf475ee2',
      message: 'Invalid tool arguments',
      context: body.context,
      status: 'error',
      tool_calls: [
        {
          name: 'search_product',
          args: { query: body.message },
          result: { success: false, error: 'Query too long' },
        },
      ],
    };
    post.mockResolvedValue({ data: response });
    await expect(new AiController(service).chat(body, 42)).resolves.toEqual(
      response,
    );
  });

  it('continues a conversation with the authenticated user and supplied context', async () => {
    const conversationId = 'a7f30edc-1a38-44ba-a71c-bb6bbf475ee2';
    const body = AiChatBodyDTO.schema.parse({
      conversation_id: conversationId,
      message: 'Có mẫu nào rẻ hơn không?',
      context: { locale: 'vi', current: 'VND' },
    });
    const response = {
      conversation_id: conversationId,
      message: 'Có mẫu khác rẻ hơn.',
      context: body.context,
      tool_calls: [],
      status: 'success',
    };
    post.mockResolvedValue({ data: response });
    await expect(new AiController(service).chat(body, 42)).resolves.toEqual(
      response,
    );
    expect(post).toHaveBeenCalledWith('/chat', { ...body, user_id: 42 });
  });

  it('accepts a null conversation ID for a new conversation', async () => {
    const body = AiChatBodyDTO.schema.parse({
      conversation_id: null,
      message: 'Hi',
    });
    post.mockResolvedValue({
      data: {
        conversation_id: 'a7f30edc-1a38-44ba-a71c-bb6bbf475ee2',
        message: 'Hello',
        context: body.context,
      },
    });
    await new AiController(service).chat(body, 42);
    expect(post).toHaveBeenCalledWith('/chat', { ...body, user_id: 42 });
  });

  it('rejects an invalid conversation ID before calling AI service', async () => {
    expect(
      AiChatBodyDTO.schema.safeParse({
        conversation_id: 'invalid',
        message: 'Hi',
      }).success,
    ).toBe(false);
    await expect(
      service.chat({ user_id: 42, conversation_id: 'invalid', message: 'Hi' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(post).not.toHaveBeenCalled();
  });

  it('preserves 404 for an unknown conversation or one owned by another user', async () => {
    post.mockRejectedValue({ isAxiosError: true, response: { status: 404 } });
    await expect(
      new AiController(service).chat(
        AiChatBodyDTO.schema.parse({
          conversation_id: 'a7f30edc-1a38-44ba-a71c-bb6bbf475ee2',
          message: 'Hi',
        }),
        42,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([
    [{ isAxiosError: true, code: 'ECONNABORTED' }, GatewayTimeoutException],
    [{ isAxiosError: true, response: { status: 400 } }, BadRequestException],
    [
      { isAxiosError: true, response: { status: 422 } },
      UnprocessableEntityException,
    ],
    [
      { isAxiosError: true, response: { status: 503 } },
      ServiceUnavailableException,
    ],
    [
      { isAxiosError: true, response: { status: 500, data: 'secret' } },
      BadGatewayException,
    ],
    [new Error('connection refused'), BadGatewayException],
  ])('maps upstream failures to HTTP exceptions', async (error, exception) => {
    post.mockRejectedValue(error);
    await expect(
      service.chat({ user_id: 42, message: 'Hi' }),
    ).rejects.toBeInstanceOf(exception);
  });

  it('rejects malformed upstream responses', async () => {
    post.mockResolvedValue({ data: { message: 'missing conversation ID' } });
    await expect(
      service.chat({ user_id: 42, message: 'Hi' }),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });
});
