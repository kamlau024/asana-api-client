import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { VerbChip } from "@/components/common/VerbChip";
import { AppHeader } from "./AppHeader";
import { Providers } from "./Providers";

const renderHeader = () =>
  render(
    <Providers>
      <AppHeader navOpen onToggleNav={() => {}} />
    </Providers>,
  );

test("the header shows the app name with the version after it", () => {
  renderHeader();
  const header = screen.getByRole("banner");
  expect(header).toHaveTextContent(/Asana API Client\s*v0\.1/);
  expect(within(header).getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
});

test("the theme switch offers light, dark and system, and applies the choice", async () => {
  renderHeader();
  const options = within(screen.getByRole("radiogroup", { name: "Theme" })).getAllByRole("radio");
  expect(options.map((o) => o.getAttribute("aria-label"))).toEqual(["Light", "Dark", "System"]);
  await userEvent.click(options[1]);
  expect(document.documentElement).toHaveClass("dark");
  expect(options[1]).toBeChecked();
});

test("the verb chip shows the verb", () => {
  render(<VerbChip verb="DELETE" />);
  expect(screen.getByText("DELETE")).toBeInTheDocument();
});

test("the icon is an equilateral triangle", () => {
  const svg = readFileSync("src/app/icon.svg", "utf8");
  const shapes = svg.match(/<(polygon|path|circle|rect|ellipse)\b/g);
  expect(shapes).toEqual(["<polygon"]);
  const points = svg
    .match(/points="([^"]+)"/)![1]
    .split(/\s+/)
    .map((p) => p.split(",").map(Number));
  expect(points).toHaveLength(3);
  const sides = points.map(([x, y], i) => Math.hypot(x - points[(i + 1) % 3][0], y - points[(i + 1) % 3][1]));
  expect(Math.max(...sides) / Math.min(...sides)).toBeLessThan(1.005);
});
