const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const DEFAULT_MODEL = "claude-sonnet-5";

/** Upper bound on `max_tokens`, so a large 목표 글자수 can't run away with cost. */
const MAX_TOKEN_BUDGET = 8000;
/** Used when a caller has no character limit to derive a budget from. */
const DEFAULT_MAX_TOKENS = MAX_TOKEN_BUDGET;

/** Appended to a response that the model was cut off mid-way through. */
export const TRUNCATION_NOTICE = "\n\n[생성이 글자수 제한으로 잘렸을 수 있습니다]";

export interface AnthropicCallResult {
  text: string;
  /** True when the API stopped because it hit `max_tokens` rather than finishing. */
  truncated: boolean;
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

/**
 * Token budget for a target character limit.
 *
 * `max_tokens` caps thinking + visible text combined, and Korean tokenizes
 * more densely than English, so allow generous headroom over the raw 글자수.
 */
export function maxTokensForCharLimit(charLimit: number): number {
  return Math.min(MAX_TOKEN_BUDGET, charLimit * 4 + 1000);
}

export async function callClaude(
  apiKey: string,
  prompt: string,
  maxTokens: number = DEFAULT_MAX_TOKENS
): Promise<AnthropicCallResult> {
  const response = await fetch(ANTHROPIC_API_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
      max_tokens: maxTokens,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new AnthropicApiError(response.status, errorBody);
  }

  const data = await response.json();
  // `content` is a list of blocks. With adaptive thinking (the default on
  // Sonnet 5) a `thinking` block can precede the `text` block, so select text
  // blocks explicitly instead of assuming `content[0]` is one.
  const text = (data.content ?? [])
    .filter((block: { type?: string }) => block.type === "text")
    .map((block: { text: string }) => block.text)
    .join("");

  return { text, truncated: data.stop_reason === "max_tokens" };
}
