import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RefineChat } from "./RefineChat";

describe("RefineChat", () => {
  it("submits the typed answer and clears the input", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<RefineChat onSubmit={onSubmit} />);

    const input = screen.getByPlaceholderText("더 구체적으로 알려주면 다시 다듬어드려요");
    await userEvent.type(input, "사실 팀 프로젝트였습니다.");
    await userEvent.click(screen.getByRole("button", { name: "다듬기" }));

    expect(onSubmit).toHaveBeenCalledWith("사실 팀 프로젝트였습니다.");
    expect(input).toHaveValue("");
  });

  it("does not submit an empty answer", async () => {
    const onSubmit = vi.fn();
    render(<RefineChat onSubmit={onSubmit} />);
    expect(screen.getByRole("button", { name: "다듬기" })).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
