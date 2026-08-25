import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const callClaudeMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/anthropic", async () => {
  const actual = await vi.importActual<typeof import("@/lib/anthropic")>("@/lib/anthropic");
  return { ...actual, callClaude: callClaudeMock };
});

import { POST } from "./route";

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/refine", { method: "POST", body: JSON.stringify(body) });
}

const basicInfo = { name: "김시온", ageOrGrade: "만 17세", targetRole: "프론트엔드" };
const section = { id: "motivation", label: "지원동기", charLimit: 500 };

beforeEach(() => {
  callClaudeMock.mockReset();
});

describe("POST /api/refine", () => {
  it("returns refined text", async () => {
    callClaudeMock.mockResolvedValue({ text: "다듬어진 문장" });

    const response = await POST(
      makeRequest({
        purpose: "job",
        basicInfo,
        section,
        previousText: "기존 문장",
        followUpAnswer: "추가 답변",
        apiKey: "sk-ant-test",
      })
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.text).toBe("다듬어진 문장");
    expect(callClaudeMock).toHaveBeenCalledWith("sk-ant-test", expect.stringContaining("기존 문장"));
  });

  it("rejects a missing api key with 400", async () => {
    const response = await POST(
      makeRequest({ purpose: "job", basicInfo, section, previousText: "x", followUpAnswer: "y", apiKey: "" })
    );
    expect(response.status).toBe(400);
    expect(callClaudeMock).not.toHaveBeenCalled();
  });
});
