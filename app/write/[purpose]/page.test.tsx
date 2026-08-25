import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/lib/supabase/session", () => ({ getSessionId: () => "session-1" }));
vi.mock("@/lib/supabase/drafts", () => ({
  loadDraft: vi.fn().mockResolvedValue(null),
  saveDraft: vi.fn().mockResolvedValue(undefined),
}));

import WritePage from "./page";

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ text: "생성된 지원동기 문장" }),
    })
  );
});

describe("WritePage", () => {
  it("renders every standard section for the job purpose", () => {
    render(<WritePage params={{ purpose: "job" }} />);
    expect(screen.getByText("지원동기")).toBeInTheDocument();
    expect(screen.getByText("성장과정")).toBeInTheDocument();
    expect(screen.getByText("직무역량/경험")).toBeInTheDocument();
  });

  it("generates a section and shows the result", async () => {
    render(<WritePage params={{ purpose: "job" }} />);
    const user = userEvent.setup();

    const textareas = screen.getAllByPlaceholderText("완성된 문장이 아니어도 됩니다. 키워드나 짧은 메모만 적어주세요.");
    await user.type(textareas[0], "고등학교 때 웹사이트를 혼자 만들어봄");

    const generateButtons = screen.getAllByRole("button", { name: "AI로 완성하기" });
    await user.click(generateButtons[0]);

    await waitFor(() => {
      expect(screen.getByText("생성된 지원동기 문장")).toBeInTheDocument();
    });
  });

  it("adds a custom question as a new section", async () => {
    render(<WritePage params={{ purpose: "job" }} />);
    const user = userEvent.setup();

    await user.type(screen.getByPlaceholderText(/실패 경험을 서술하시오/), "협업 갈등 해결 경험");
    await user.click(screen.getByRole("button", { name: "문항 추가" }));

    expect(screen.getByText("협업 갈등 해결 경험")).toBeInTheDocument();
  });
});
