# Day 67 — AI Model Integration (Addis Eats)

## What was added

- `src/common/ai/`: `AiService` contract, deterministic fake, OpenAI-compatible provider, dependency token and module.
- `prompts/triage.system.md`: version-controlled system prompt loaded at application startup.
- `src/support-messages/`: public support-message endpoint, in-memory store, background event listener, DTO validation and safe fallback.
- `starter/triage.cases.json`: twenty evaluation cases, including five Amharic messages.
- `starter/injection-cases.md`: six prompt-injection examples.
- `src/common/ai/fake-ai.service.spec.ts`: repeatable evaluation against the fake implementation.

## Start without an API key

Keep `AI_PROVIDER=fake` in `.env` (or omit it; fake is the default). Run:

```bash
npm run build
npm run start:dev
```

Submit a complaint:

```http
POST http://localhost:3000/api/v1/support-messages
Content-Type: application/json

{"message":"My food never arrived"}
```

The API returns HTTP 201 with `status: PENDING` immediately. The event listener classifies it in the background. Then call:

```http
GET http://localhost:3000/api/v1/support-messages
```

The status should become `CLASSIFIED`; if the provider fails or returns invalid JSON/values it becomes `FALLBACK` with `{ "category": "OTHER", "urgency": "LOW" }`.

## Optional real provider

Set these in `.env` only if you have a provider key:

```env
AI_PROVIDER=openai
OPENAI_API_KEY=your_key_here
AI_MODEL=gpt-4o-mini
AI_BASE_URL=https://api.openai.com/v1
```

Never commit `.env`. The provider call has a 10-second timeout, a 40-token response ceiling and at most two retries for HTTP 429/5xx responses. The request sends only the complaint text, not customer profile details.

## Evaluate the prompt

```bash
npm test -- --runInBand src/common/ai/fake-ai.service.spec.ts
```

The test reports a score over the twenty sample cases and checks that it exceeds 80%. The fake is deterministic and designed for offline development; it is not a substitute for evaluating a real model. Real-provider prompt evaluation should be run deliberately because it consumes tokens and may cost money.

## Important limitations

- Support records are stored in memory for this exercise. They disappear when the server restarts; production should use a repository/database and durable background queue (Day 68).
- The public endpoint accepts only a message string. Do not add names, phone numbers or addresses to the prompt.
- AI output is untrusted: JSON parsing and DTO validation are mandatory. The model does not decide refunds, totals, delivery routing or other consequential actions.
- Streaming is not used for structured triage. Validate the complete JSON result before saving it.
