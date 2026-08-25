import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/lib/supabase/session", () => ({ getSessionId: () => "session-1" }));
vi.mock("@/lib/supabase/drafts", () => ({
  loadDraft: vi.fn().mockResolvedValue(null),
  saveDraft: vi.fn().mockResolvedValue(undefined),
}));

import WritePage from "./page";
import { loadDraft, saveDraft } from "@/lib/supabase/drafts";

const loadDraftMock = vi.mocked(loadDraft);
const saveDraftMock = vi.mocked(saveDraft);

const MEMO_PLACEHOLDER = "완성된 문장이 아니어도 됩니다. 키워드나 짧은 메모만 적어주세요.";

beforeEach(() => {
  window.localStorage.clear();
  loadDraftMock.mockReset();
  loadDraftMock.mockResolvedValue(null);
  saveDraftMock.mockReset();
  saveDraftMock.mockResolvedValue(undefined);
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ text: "생성된 지원동기 문장" }),
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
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

    const textareas = screen.getAllByPlaceholderText(MEMO_PLACEHOLDER);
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

  it("shows the API error message when generation fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: "AI 생성에 실패했습니다. API 키를 확인해주세요." }),
      })
    );

    render(<WritePage params={{ purpose: "job" }} />);
    const user = userEvent.setup();

    await user.type(screen.getAllByPlaceholderText(MEMO_PLACEHOLDER)[0], "메모");
    await user.click(screen.getAllByRole("button", { name: "AI로 완성하기" })[0]);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("AI 생성에 실패했습니다. API 키를 확인해주세요.");
    });
    // The button is usable again, and no bogus result was rendered.
    expect(screen.getAllByRole("button", { name: "AI로 완성하기" })[0]).toBeEnabled();
  });

  it("clears a previous error once generation succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, json: async () => ({ error: "API 키를 입력해주세요." }) })
      .mockResolvedValue({ ok: true, json: async () => ({ text: "생성된 지원동기 문장" }) });
    vi.stubGlobal("fetch", fetchMock);

    render(<WritePage params={{ purpose: "job" }} />);
    const user = userEvent.setup();

    await user.type(screen.getAllByPlaceholderText(MEMO_PLACEHOLDER)[0], "메모");
    await user.click(screen.getAllByRole("button", { name: "AI로 완성하기" })[0]);
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());

    await user.click(screen.getAllByRole("button", { name: "AI로 완성하기" })[0]);
    await waitFor(() => expect(screen.getByText("생성된 지원동기 문장")).toBeInTheDocument());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not autosave before the draft load resolves", async () => {
    vi.useFakeTimers();
    let resolveLoad: (value: null) => void = () => {};
    loadDraftMock.mockReturnValue(
      new Promise((resolve) => {
        resolveLoad = resolve;
      })
    );

    render(<WritePage params={{ purpose: "job" }} />);

    // Well past the 800ms autosave debounce, but the load has not resolved.
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(saveDraftMock).not.toHaveBeenCalled();

    // Let the load settle (and `hydrated` flush) before the autosave timer runs.
    await act(async () => {
      resolveLoad(null);
    });
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(saveDraftMock).toHaveBeenCalled();
  });

  it("does not autosave before a rejected draft load settles, then still saves", async () => {
    vi.useFakeTimers();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    let rejectLoad: (reason: Error) => void = () => {};
    loadDraftMock.mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectLoad = reject;
      })
    );

    render(<WritePage params={{ purpose: "job" }} />);

    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(saveDraftMock).not.toHaveBeenCalled();

    await act(async () => {
      rejectLoad(new Error("supabase down"));
    });
    await act(() => vi.advanceTimersByTimeAsync(2000));

    // The failure is logged, not thrown, and autosave resumes.
    expect(consoleError).toHaveBeenCalled();
    expect(saveDraftMock).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("stays usable after a rejected draft load", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    loadDraftMock.mockRejectedValue(new Error("supabase down"));

    render(<WritePage params={{ purpose: "job" }} />);
    const user = userEvent.setup();

    expect(screen.getByText("지원동기")).toBeInTheDocument();

    await user.type(screen.getAllByPlaceholderText(MEMO_PLACEHOLDER)[0], "메모");
    await user.click(screen.getAllByRole("button", { name: "AI로 완성하기" })[0]);

    await waitFor(() => {
      expect(screen.getByText("생성된 지원동기 문장")).toBeInTheDocument();
    });
    consoleError.mockRestore();
  });
});
