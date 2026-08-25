import { describe, it, expect, vi, afterEach } from "vitest";
import { callClaude, AnthropicApiError } from "./anthropic";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("callClaude", () => {
  it("returns the text from a successful response", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ text: "생성된 자소서 문장입니다." }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await callClaude("sk-ant-test", "프롬프트");

    expect(result.text).toBe("생성된 자소서 문장입니다.");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.anthropic.com/v1/messages",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "x-api-key": "sk-ant-test" }),
      })
    );
  });

  it("throws AnthropicApiError on a non-ok response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 401, text: async () => "invalid key" })
    );

    await expect(callClaude("bad-key", "프롬프트")).rejects.toBeInstanceOf(AnthropicApiError);
  });
});
