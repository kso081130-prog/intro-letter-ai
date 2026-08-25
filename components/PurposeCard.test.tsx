import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PurposeCard } from "./PurposeCard";

describe("PurposeCard", () => {
  it("links to /write/<purpose>", () => {
    render(<PurposeCard purpose="job" title="취업/이직" description="설명" />);
    const link = screen.getByRole("link", { name: /취업\/이직/ });
    expect(link).toHaveAttribute("href", "/write/job");
    expect(screen.getByText("설명")).toBeInTheDocument();
  });
});
