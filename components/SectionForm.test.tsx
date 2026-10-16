import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SectionForm } from "./SectionForm";

const section = { id: "motivation", label: "지원동기", charLimit: 500, memo: "" };

describe("SectionForm", () => {
  it("disables the generate button until a memo is entered", async () => {
    const onGenerate = vi.fn();
    render(
      <SectionForm
        section={section}
        onMemoChange={vi.fn()}
        onCharLimitChange={vi.fn()}
        onGenerate={onGenerate}
        generating={false}
        onConfirmToggle={vi.fn()}
        onRefine={vi.fn()}
      />
    );
    expect(screen.getByRole("button", { name: "AI로 완성하기" })).toBeDisabled();
  });

  it("calls onGenerate with the section id when clicked", async () => {
    const onGenerate = vi.fn();
    render(
      <SectionForm
        section={{ ...section, memo: "메모 있음" }}
        onMemoChange={vi.fn()}
        onCharLimitChange={vi.fn()}
        onGenerate={onGenerate}
        generating={false}
        onConfirmToggle={vi.fn()}
        onRefine={vi.fn()}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "AI로 완성하기" }));
    expect(onGenerate).toHaveBeenCalledWith("motivation");
  });

  it("shows the result and refine chat once a result exists", () => {
    render(
      <SectionForm
        section={{ ...section, memo: "메모 있음" }}
        onMemoChange={vi.fn()}
        onCharLimitChange={vi.fn()}
        onGenerate={vi.fn()}
        result={{ id: "motivation", label: "지원동기", text: "완성 문장", confirmed: false }}
        generating={false}
        onConfirmToggle={vi.fn()}
        onRefine={vi.fn()}
      />
    );
    expect(screen.getByText("완성 문장")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("더 구체적으로 알려주면 다시 다듬어드려요")).toBeInTheDocument();
  });

  it("passes its char limit through to the result's character count", () => {
    render(
      <SectionForm
        section={{ ...section, memo: "메모 있음", charLimit: 800 }}
        onMemoChange={vi.fn()}
        onCharLimitChange={vi.fn()}
        onGenerate={vi.fn()}
        result={{ id: "motivation", label: "지원동기", text: "완성 문장", confirmed: false }}
        generating={false}
        onConfirmToggle={vi.fn()}
        onRefine={vi.fn()}
      />
    );
    // "완성 문장" is 5 characters.
    expect(screen.getByText("5자 / 목표 800자")).toBeInTheDocument();
  });

  it("renders an error message when the error prop is present", () => {
    render(
      <SectionForm
        section={{ ...section, memo: "메모 있음" }}
        onMemoChange={vi.fn()}
        onCharLimitChange={vi.fn()}
        onGenerate={vi.fn()}
        error="API 키를 입력해주세요."
        generating={false}
        onConfirmToggle={vi.fn()}
        onRefine={vi.fn()}
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent("API 키를 입력해주세요.");
  });

  it("renders no error message when the error prop is absent", () => {
    render(
      <SectionForm
        section={{ ...section, memo: "메모 있음" }}
        onMemoChange={vi.fn()}
        onCharLimitChange={vi.fn()}
        onGenerate={vi.fn()}
        generating={false}
        onConfirmToggle={vi.fn()}
        onRefine={vi.fn()}
      />
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
