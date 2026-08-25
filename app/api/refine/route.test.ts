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
  return new NextRequest("http://localhost/api/refine", { method: "POST", body: JSON.stringify(body) });
}

const basicInfo = { name: "김시온", ageOrGrade: "만 17세", targetRole: "프론트엔드" };
const section = { id: "motivation", label: "지원동기", charLimit: 500 };

beforeEach(() => {
  callClaudeMock.mockReset();
});

describe("POST /api/refine", () => {
  function refineRequest() {
    return makeRequest({
      purpose: "job",
      basicInfo,
      section,
      previousText: "기존 문장",
      followUpAnswer: "추가 답변",
      apiKey: "sk-ant-test",
    });
  }

  it("returns refined text", async () => {
    callClaudeMock.mockResolvedValue({ text: "다듬어진 문장", truncated: false });

    const response = await POST(refineRequest());
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.text).toBe("다듬어진 문장");
    // charLimit 500 -> 500 * 4 + 1000
    expect(callClaudeMock).toHaveBeenCalledWith("sk-ant-test", expect.stringContaining("기존 문장"), 3000);
  });

  it("trims refined text that overshoots the character limit", async () => {
    callClaudeMock.mockResolvedValue({ text: "가".repeat(700), truncated: false });

    const data = await (await POST(refineRequest())).json();

    expect(data.text).toHaveLength(500);
  });

  it("appends a Korean notice when the response was truncated", async () => {
    callClaudeMock.mockResolvedValue({ text: "잘린 문장", truncated: true });

    const data = await (await POST(refineRequest())).json();

    expect(data.text).toBe(`잘린 문장${TRUNCATION_NOTICE}`);
  });

  it("rejects a missing api key with 400", async () => {
    const response = await POST(
      makeRequest({ purpose: "job", basicInfo, section, previousText: "x", followUpAnswer: "y", apiKey: "" })
    );
    expect(response.status).toBe(400);
    expect(callClaudeMock).not.toHaveBeenCalled();
  });
});
