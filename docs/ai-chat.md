# AI chat

`POST /api/ai/chat` requires a Bearer token and the endpoint permission. FastE supplies `user_id` from the authenticated user; do not send it in the body.

```json
{
  "command": "/search-product",
  "message": "Tôi muốn tìm tai nghe dưới 600k",
  "context": { "locale": "vi", "current": "VND" }
}
```

- Omit `command` or send `""` for normal Gemini chat with automatic tool selection.
- Send `"command": "/help", "message": ""` for command help.
- Send `"command": "/my-orders", "message": ""` for the current user's five most recent orders. Order ID, status, payment method and creation time are included in `tool_calls`.
- Send `"command": "/search-product"` with a natural-language request in `message`. Gemini extracts the keyword, optional price bounds, and result limit before product search runs. The extracted keyword is limited to 1–100 characters, not the original message.
- Include `conversation_id` to continue a conversation. Omit it or send `null` to start a new one.
- Unsupported commands, invalid UUIDs, and empty chat/search messages are rejected with HTTP 400 by FastE. Upstream schema validation errors retain HTTP 422.

The response envelope's `data` contains `conversation_id`, `message`, `context`, `tool_calls`, and `status`. Tool failures can return HTTP 200 with `data.status: "error"`; inspect `tool_calls` for the details.

`/help` and `/my-orders` skip Gemini and add no LLM usage records. `/search-product` uses one structured Gemini call to extract parameters, with token usage saved in `ai_llm_calls` and included in `/ai/monitor`. All commands save conversation messages and return tool results without AI rewriting. An assistant message's `model` may be null for commands; use `ai_llm_calls` for usage reporting.

In automatic mode, Gemini may also call `get_my_orders` with an optional `order_id` or `limit` (1–20). AI service binds the tool to the authenticated user ID forwarded by FastE. The `/my-orders` command currently passes no tool arguments, so it uses the default five recent orders.

## Reloading product cards

`GET /api/ai/conversations/:id/messages` returns `tool_calls` alongside each message's `content`. AI service saves the assistant's tool results in `ai_messages.tool_calls` in the same transaction as the messages and token usage. The format matches `tool_calls` from the live chat response.
Pass `sortOrder=asc` or `sortOrder=desc` to choose message order; it defaults to `asc`.

Render product cards from `tool_calls[].result.data.products` for successful `search_product` results. Each product includes the tool's `images`, `shop`, and `skus`; `content` remains the text reply. Tool results are a snapshot from the time of the chat, so check current product data before checkout.

Existing messages receive an empty array; the original tool results cannot be recovered from text. Apply migration `20261214010000_add_ai_message_tool_calls` before restarting either service with the new code:

```bash
npx prisma migrate deploy
npx prisma generate
```
