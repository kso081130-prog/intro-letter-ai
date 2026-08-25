import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiKeyInput } from "./ApiKeyInput";

beforeEach(() => {
  window.localStorage.clear();
});

describe("ApiKeyInput", () => {
  it("saves typed key to localStorage and calls onChange", async () => {
    const onChange = vi.fn();
    render(<ApiKeyInput onChange={onChange} />);
    const input = screen.getByLabelText("Anthropic API 키");

    await userEvent.type(input, "sk-ant-abc");

    expect(window.localStorage.getItem("intro-letter-ai:api-key")).toBe("sk-ant-abc");
    expect(onChange).toHaveBeenLastCalledWith("sk-ant-abc");
  });

  it("restores a stored key on first render and notifies the parent once", async () => {
    window.localStorage.setItem("intro-letter-ai:api-key", "sk-ant-stored");
    const onChange = vi.fn();

    const { rerender } = render(<ApiKeyInput onChange={onChange} />);

    expect(screen.getByLabelText("Anthropic API 키")).toHaveValue("sk-ant-stored");
    expect(onChange).toHaveBeenCalledWith("sk-ant-stored");
    expect(onChange).toHaveBeenCalledTimes(1);

    rerender(<ApiKeyInput onChange={onChange} />);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("does not call onChange when there is no stored key", () => {
    const onChange = vi.fn();
    render(<ApiKeyInput onChange={onChange} />);
    expect(screen.getByLabelText("Anthropic API 키")).toHaveValue("");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows the issuance guide when the guide button is clicked", async () => {
    render(<ApiKeyInput onChange={vi.fn()} />);
    expect(screen.queryByText(/console.anthropic.com/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /API 키는 어떻게 발급하나요/ }));

    expect(screen.getByText(/console.anthropic.com/)).toBeInTheDocument();
    expect(screen.getByText(/결제 수단 등록이 필요/)).toBeInTheDocument();
  });
});
