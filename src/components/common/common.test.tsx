import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { CodeBlock } from "./CodeBlock";
import { Markdown } from "./Markdown";

test("descriptions show formatting and links from the spec", () => {
  render(<Markdown>{"<b>Required scope</b> see [guide](/docs/x) and `code`"}</Markdown>);
  expect(screen.getByText("Required scope").tagName).toBe("B");
  expect(screen.getByRole("link", { name: "guide" })).toHaveAttribute("href", "https://developers.asana.com/docs/x");
});

test("nothing in a description can run as a script", () => {
  const { container } = render(
    <Markdown>
      {`<script>alert(1)</script><img src=x onerror="alert(1)"><a href="javascript:alert(1)">a</a> <iframe src="https://x.test"></iframe><svg onload="alert(1)"></svg>\n\n[b](javascript:alert(1))`}
    </Markdown>,
  );
  expect(container.querySelector("script, iframe, svg")).toBeNull();
  expect(container.innerHTML).not.toMatch(/onerror|onload|javascript:/i);
  expect(container).toHaveTextContent("a b");
});

test("a code block copies its exact text", async () => {
  const user = userEvent.setup();
  render(<CodeBlock label="curl command" code={"curl \\\n  'x'"} />);
  await user.click(screen.getByRole("button", { name: "Copy curl command" }));
  expect(await navigator.clipboard.readText()).toBe("curl \\\n  'x'");
  expect(await screen.findByText("Copied")).toBeInTheDocument();
});

test("a code block colors its language and still copies the exact text", async () => {
  const user = userEvent.setup();
  const code = '{\n  "name": "Buy milk"\n}';
  render(<CodeBlock label="response body" code={code} language="json" />);
  expect(screen.getByText('"name"')).toHaveClass("text-code-key");
  expect(screen.getByText('"Buy milk"')).toHaveClass("text-code-string");
  expect(screen.getByRole("region").querySelector("pre")!.textContent).toBe(code);
  await user.click(screen.getByRole("button", { name: "Copy response body" }));
  expect(await navigator.clipboard.readText()).toBe(code);
});

test("a code block without a language is plain", () => {
  render(<CodeBlock label="response body" code={'<html>"x"</html>'} />);
  expect(screen.getByRole("region").querySelector("pre span")).toBeNull();
});
