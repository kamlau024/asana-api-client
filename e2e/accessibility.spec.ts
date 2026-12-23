import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, idInput, open, pasteId, saveToken, test } from "./fixtures";

async function seriousIssues(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map(
      (v) =>
        `${v.id}: ${v.nodes
          .slice(0, 3)
          .map((n) => `${n.target.join(" ")} ${n.failureSummary}`)
          .join(" | ")}`,
    );
}

const PAGES = ["/", "/settings", "/endpoints/projects/getProjects", "/endpoints/tasks/createTask"];
for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    for (const path of PAGES) {
      test(`${path} has no serious accessibility issues`, async ({ page }) => {
        await open(page, path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        expect(await seriousIssues(page)).toEqual([]);
      });
    }

    test("the chosen option of a toggle stands out", async ({ page }) => {
      await open(page, "/");
      const group = page.getByRole("banner").getByRole("radiogroup");
      const chosen = await luminance(group.getByRole("radio", { checked: true }));
      const other = await luminance(group.getByRole("radio", { checked: false }).first());
      const [light, dark] = [Math.max(chosen, other), Math.min(chosen, other)];
      expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(3);
    });

    test("results have no serious accessibility issues", async ({ page }) => {
      await saveToken(page);
      await open(page, "/endpoints/tasks/getTask");
      await pasteId(page, "task_gid", "404");
      await page.getByRole("button", { name: "Get a task" }).click();
      await expect(page.getByRole("status")).toBeVisible();
      expect(await seriousIssues(page)).toEqual([]);
    });

    test("highlighted code has no serious accessibility issues", async ({ page }) => {
      await saveToken(page);
      await open(page, "/endpoints/projects/getProjects");
      await page.getByRole("button", { name: "Get multiple projects" }).click();
      await page.getByRole("tab", { name: "Raw JSON" }).click();
      const body = page.getByRole("region", { name: "response body" });
      await expect(body.getByText('"name"').first()).toHaveCSS(
        "color",
        colorScheme === "light" ? "rgb(11, 92, 173)" : "rgb(158, 220, 242)",
      );
      expect(await seriousIssues(page)).toEqual([]);
    });

    test("pinned groups have no serious accessibility issues", async ({ page }) => {
      await open(page, "/");
      await page.getByRole("button", { name: "Pin Jobs", exact: true }).click();
      await expect(page.getByRole("region", { name: "Pinned" })).toBeVisible();
      expect(await seriousIssues(page)).toEqual([]);
    });

    test("the API totals popup has no serious accessibility issues", async ({ page }) => {
      await open(page, "/");
      await page.getByRole("button", { name: "About API Resources" }).click();
      await expect(page.getByRole("dialog", { name: "API Resources" })).toContainText("311");
      expect(await seriousIssues(page)).toEqual([]);
    });

    test("an open picker has no serious accessibility issues", async ({ page }) => {
      await saveToken(page);
      await open(page, "/endpoints/tasks/getTasks");
      await idInput(page, "assignee").click();
      await page.getByRole("button", { name: "Workspace: choose" }).click();
      await page.getByRole("option", { name: /Acme/ }).click();
      await expect(page.getByRole("option", { name: /Ann Tester/ })).toBeVisible();
      expect(await seriousIssues(page)).toEqual([]);
    });
  });
}

/** Relative luminance of what is seen behind an element, with see-through layers painted in order. */
const luminance = (element: Locator) =>
  element.evaluate((node) => {
    const context = document.createElement("canvas").getContext("2d")!;
    const layers: string[] = [];
    for (let e: Element | null = node; e; e = e.parentElement) layers.unshift(getComputedStyle(e).backgroundColor);
    for (const color of layers) {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
    }
    const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  });
