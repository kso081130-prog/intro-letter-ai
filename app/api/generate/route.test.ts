import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const callClaudeMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/anthropic", async () => {
  const actual = await vi.importActual<typeof import("@/lib/anthropic")>("@/lib/anthropic");
  return { ...actual, callClaude: callClaudeMock };
});

import { POST } from "./route";
import { TRUNCATION_NOTICE } from "@/lib/anthropic";

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/generate", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

const basicInfo = { name: "김시온", ageOrGrade: "만 17세", targetRole: "프론트엔드" };
const section = { id: "motivation", label: "지원동기", charLimit: 500, memo: "메모 내용" };

beforeEach(() => {
  callClaudeMock.mockReset();
  process.env.ENABLE_SHARED_API_KEY = "false";
});

describe("POST /api/generate", () => {
  it("returns generated text when given a user api key", async () => {
    callClaudeMock.mockResolvedValue({ text: "완성된 문장", truncated: false });

    const response = await POST(makeRequest({ purpose: "job", basicInfo, section, apiKey: "sk-ant-test" }));
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.text).toBe("완성된 문장");
    // charLimit 500 -> 500 * 4 + 1000
    expect(callClaudeMock).toHaveBeenCalledWith("sk-ant-test", expect.stringContaining("지원동기"), 3000);
  });

  it("trims generated text that overshoots the character limit", async () => {
    callClaudeMock.mockResolvedValue({ text: "가".repeat(650), truncated: false });

    const response = await POST(makeRequest({ purpose: "job", basicInfo, section, apiKey: "sk-ant-test" }));
    const data = await response.json();

    expect(data.text).toHaveLength(500);
  });

  it("appends a Korean notice when the response was truncated", async () => {
    callClaudeMock.mockResolvedValue({ text: "잘린 문장", truncated: true });

    const response = await POST(makeRequest({ purpose: "job", basicInfo, section, apiKey: "sk-ant-test" }));
    const data = await response.json();

    expect(data.text).toBe(`잘린 문장${TRUNCATION_NOTICE}`);
  });

  it("rejects an empty memo with 400", async () => {
    const response = await POST(
      makeRequest({ purpose: "job", basicInfo, section: { ...section, memo: "  " }, apiKey: "sk-ant-test" })
    );
    expect(response.status).toBe(400);
  });

  it("rejects a missing api key when shared key is disabled", async () => {
    const response = await POST(makeRequest({ purpose: "job", basicInfo, section, apiKey: "" }));
    expect(response.status).toBe(400);
    expect(callClaudeMock).not.toHaveBeenCalled();
  });
});
