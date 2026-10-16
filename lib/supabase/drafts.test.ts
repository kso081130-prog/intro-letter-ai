import { describe, it, expect, vi, beforeEach } from "vitest";

const upsertMock = vi.fn();
const maybeSingleMock = vi.fn();
const getSupabaseMock = vi.fn();

const supabaseStub = {
  from: vi.fn(() => ({
    upsert: upsertMock,
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: maybeSingleMock,
        })),
      })),
    })),
  })),
};

vi.mock("./client", () => ({
  getSupabase: () => getSupabaseMock(),
}));

import { saveDraft, loadDraft } from "./drafts";

const formData = {
  basicInfo: { name: "김시온", ageOrGrade: "만 17세", targetRole: "프론트엔드" },
  sections: [{ id: "motivation", label: "지원동기", charLimit: 500, memo: "메모" }],
};

beforeEach(() => {
  getSupabaseMock.mockReset();
  getSupabaseMock.mockReturnValue(supabaseStub);
});

describe("saveDraft", () => {
  beforeEach(() => {
    upsertMock.mockReset();
  });

  it("upserts the draft row and does not throw on success", async () => {
    upsertMock.mockResolvedValue({ error: null });
    await expect(saveDraft("session-1", "job", formData, [])).resolves.toBeUndefined();
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({ session_id: "session-1", purpose: "job", form_data: formData }),
      { onConflict: "session_id,purpose" }
    );
  });

  it("throws when Supabase returns an error", async () => {
    upsertMock.mockResolvedValue({ error: new Error("db down") });
    await expect(saveDraft("session-1", "job", formData, [])).rejects.toThrow("db down");
  });

  it("no-ops without throwing when Supabase is not configured", async () => {
    getSupabaseMock.mockReturnValue(null);
    await expect(saveDraft("session-1", "job", formData, [])).resolves.toBeUndefined();
    expect(upsertMock).not.toHaveBeenCalled();
  });
});

describe("loadDraft", () => {
  beforeEach(() => {
    maybeSingleMock.mockReset();
  });

  it("returns the row when found", async () => {
    const row = { id: "1", session_id: "session-1", purpose: "job", form_data: formData, results: [], updated_at: "now" };
    maybeSingleMock.mockResolvedValue({ data: row, error: null });
    await expect(loadDraft("session-1", "job")).resolves.toEqual(row);
  });

  it("returns null when not found", async () => {
    maybeSingleMock.mockResolvedValue({ data: null, error: null });
    await expect(loadDraft("session-1", "job")).resolves.toBeNull();
  });

  it("returns null when Supabase is not configured", async () => {
    getSupabaseMock.mockReturnValue(null);
    await expect(loadDraft("session-1", "job")).resolves.toBeNull();
    expect(maybeSingleMock).not.toHaveBeenCalled();
  });
});
