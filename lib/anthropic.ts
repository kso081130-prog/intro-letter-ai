const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const DEFAULT_MODEL = "claude-sonnet-5";

export interface AnthropicCallResult {
  text: string;
}

export class AnthropicApiError extends Error {
  status: number;
  body: string;

  constructor(status: number, body: string) {
    super(`Anthropic API error (${status}): ${body}`);
    this.name = "AnthropicApiError";
    this.status = status;
    this.body = body;
  }
}

export async function callClaude(apiKey: string, prompt: string): Promise<AnthropicCallResult> {
  const response = await fetch(ANTHROPIC_API_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new AnthropicApiError(response.status, errorBody);
  }

  const data = await response.json();
  const text = data.content?.[0]?.text ?? "";
  return { text };
}
