import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ResultSection } from "./ResultSection";

const result = { id: "motivation", label: "지원동기", text: "완성된 문장입니다.", confirmed: false };

beforeEach(() => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
});

describe("ResultSection", () => {
  it("renders the generated text", () => {
    render(<ResultSection result={result} targetCharLimit={500} onConfirmToggle={vi.fn()} />);
    expect(screen.getByText("완성된 문장입니다.")).toBeInTheDocument();
  });

  it("copies the text to the clipboard on click", async () => {
    render(<ResultSection result={result} targetCharLimit={500} onConfirmToggle={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "복사" }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("완성된 문장입니다.");
  });

  it("shows the character count against the target limit", () => {
    render(<ResultSection result={result} targetCharLimit={500} onConfirmToggle={vi.fn()} />);
    // "완성된 문장입니다." is 10 characters.
    expect(screen.getByText("10자 / 목표 500자")).toBeInTheDocument();
  });

  it("reflects the target limit it was given", () => {
    render(<ResultSection result={result} targetCharLimit={800} onConfirmToggle={vi.fn()} />);
    expect(screen.getByText("10자 / 목표 800자")).toBeInTheDocument();
  });

  it("calls onConfirmToggle when the checkbox is toggled", async () => {
    const onConfirmToggle = vi.fn();
    render(<ResultSection result={result} targetCharLimit={500} onConfirmToggle={onConfirmToggle} />);
    await userEvent.click(screen.getByRole("checkbox"));
    expect(onConfirmToggle).toHaveBeenCalled();
  });
});
