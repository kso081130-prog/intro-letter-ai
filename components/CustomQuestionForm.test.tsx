import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CustomQuestionForm } from "./CustomQuestionForm";

describe("CustomQuestionForm", () => {
  it("calls onAdd with the label and char limit, then clears the label", async () => {
    const onAdd = vi.fn();
    render(<CustomQuestionForm onAdd={onAdd} />);

    const labelInput = screen.getByPlaceholderText(/실패 경험을 서술하시오/);
    await userEvent.type(labelInput, "협업 중 갈등을 해결한 경험");
    await userEvent.click(screen.getByRole("button", { name: "문항 추가" }));

    expect(onAdd).toHaveBeenCalledWith("협업 중 갈등을 해결한 경험", 500);
    expect(labelInput).toHaveValue("");
  });

  it("does not call onAdd when the label is empty", async () => {
    const onAdd = vi.fn();
    render(<CustomQuestionForm onAdd={onAdd} />);
    await userEvent.click(screen.getByRole("button", { name: "문항 추가" }));
    expect(onAdd).not.toHaveBeenCalled();
  });
});
