import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "./Button";

describe("Button", () => {
  it("renders its children as a button", () => {
    render(<Button>Vote</Button>);
    expect(screen.getByRole("button", { name: "Vote" })).toBeInTheDocument();
  });

  it("respects the disabled state", () => {
    render(<Button disabled>Vote</Button>);
    expect(screen.getByRole("button", { name: "Vote" })).toBeDisabled();
  });

  it("applies the primary variant classes by default", () => {
    render(<Button>Vote</Button>);
    expect(screen.getByRole("button", { name: "Vote" })).toHaveClass(
      "bg-accent",
    );
  });

  it("applies a secondary variant when requested", () => {
    render(<Button variant="secondary">Back</Button>);
    expect(screen.getByRole("button", { name: "Back" })).toHaveClass(
      "bg-surface",
    );
  });
});
