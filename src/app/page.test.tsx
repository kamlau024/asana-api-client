import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Home from "./page";

test("home page names the app in its main heading", () => {
  render(<Home />);
  expect(screen.getByRole("heading", { level: 1, name: "Asana API Client" })).toBeInTheDocument();
});

test("home page asks for a token and links into every group", () => {
  render(<Home />);
  expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
  const links = screen.getAllByRole("link", { name: /endpoints?$/ });
  expect(links).toHaveLength(59);
  expect(screen.getByRole("link", { name: "Jobs 1 endpoint" })).toHaveAttribute("href", "/endpoints/jobs/getJob");
});
