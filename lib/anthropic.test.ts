import { describe, it, expect, vi, afterEach } from "vitest";
import { callClaude, maxTokensForCharLimit, AnthropicApiError, TRUNCATION_NOTICE } from "./anthropic";

afterEach(() => {
  vi.unstubAllGlobals();
});

function requestBody(fetchMock: ReturnType<typeof vi.fn>) {
  return JSON.parse(fetchMock.mock.calls[0][1].body);
}

describe("callClaude", () => {
  it("returns the text from a successful response", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        content: [{ type: "text", text: "생성된 자소서 문장입니다." }],
        stop_reason: "end_turn",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await callClaude("sk-ant-test", "프롬프트");

    expect(result.text).toBe("생성된 자소서 문장입니다.");
    expect(result.truncated).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.anthropic.com/v1/messages",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "x-api-key": "sk-ant-test" }),
      })
    );
  });

  it("extracts the text when a thinking block precedes it", async () => {
    // Sonnet 5 runs adaptive thinking by default when `thinking` is omitted, so
    // content[0] can be a thinking block rather than the text block.
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        content: [
          { type: "thinking", thinking: "메모를 어떻게 문장으로 풀지 검토합니다." },
          { type: "text", text: "생성된 자소서 문장입니다." },
        ],
        stop_reason: "end_turn",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await callClaude("sk-ant-test", "프롬프트");

    expect(result.text).toBe("생성된 자소서 문장입니다.");
  });

  it("joins multiple text blocks and ignores non-text blocks", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          content: [
            { type: "thinking", thinking: "..." },
            { type: "text", text: "앞부분." },
            { type: "text", text: "뒷부분." },
          ],
        }),
      })
    );

    const result = await callClaude("sk-ant-test", "프롬프트");

    expect(result.text).toBe("앞부분.뒷부분.");
  });

  it("returns an empty string when the response has no text block", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ content: [] }) })
    );

    await expect(callClaude("sk-ant-test", "프롬프트")).resolves.toEqual({ text: "", truncated: false });
  });

  it("flags truncation when the model stopped at max_tokens", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ content: [{ type: "text", text: "잘린 문장" }], stop_reason: "max_tokens" }),
      })
    );

    const result = await callClaude("sk-ant-test", "프롬프트");

    expect(result.truncated).toBe(true);
  });

  it("sends the caller's token budget as max_tokens", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ type: "text", text: "결과" }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await callClaude("sk-ant-test", "프롬프트", 3000);

    expect(requestBody(fetchMock).max_tokens).toBe(3000);
  });

  it("defaults max_tokens well above the old 1024 cap", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ type: "text", text: "결과" }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await callClaude("sk-ant-test", "프롬프트");

    expect(requestBody(fetchMock).max_tokens).toBe(8000);
  });

  it("throws AnthropicApiError on a non-ok response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 401, text: async () => "invalid key" })
    );

    await expect(callClaude("bad-key", "프롬프트")).rejects.toBeInstanceOf(AnthropicApiError);
  });
});

describe("maxTokensForCharLimit", () => {
  it("gives generous headroom over the character limit", () => {
    expect(maxTokensForCharLimit(500)).toBe(3000);
    expect(maxTokensForCharLimit(800)).toBe(4200);
  });

  it("caps the budget so cost cannot run away", () => {
    expect(maxTokensForCharLimit(2000)).toBe(8000);
    expect(maxTokensForCharLimit(100000)).toBe(8000);
  });
});

describe("TRUNCATION_NOTICE", () => {
  it("is a Korean, user-visible notice", () => {
    expect(TRUNCATION_NOTICE).toContain("잘렸을 수 있습니다");
  });
});
