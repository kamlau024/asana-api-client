import type { Page } from "@playwright/test";
import { expect, idInput, open, saveToken, test } from "./fixtures";

const TASKS = "/endpoints/tasks/getTasks";

const pick = async (page: Page, button: string, option: RegExp) => {
  await page.getByRole("button", { name: button }).click();
  await page.getByRole("option", { name: option }).first().click();
};

test("choose a section by name, through its project, and send its ID", async ({ page }) => {
  await saveToken(page);
  await open(page, TASKS);
  await idInput(page, "section").click();
  await pick(page, "Workspace: choose", /Acme/);
  await pick(page, "Project: choose", /^Project 1 /);
  await page.getByRole("option", { name: /In progress/ }).click();
  await expect(idInput(page, "section")).toContainText("In progress 2002");

  await page.getByRole("button", { name: "Get multiple tasks" }).click();
  await expect(page.getByRole("status")).toContainText("200 OK");
  const curl = page.getByRole("region", { name: "curl command" });
  await expect(curl).toContainText("/tasks?section=2002");

  await page.reload();
  await expect(idInput(page, "section")).toContainText("In progress 2002");
  await idInput(page, "section").click();
  await expect(page.getByRole("button", { name: "Project: Project 1" })).toBeVisible();
});

test("nothing is asked of Asana until a picker opens", async ({ page }) => {
  const relayed: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/relay")) relayed.push(request.postDataJSON().operationId);
  });
  await saveToken(page);
  await open(page, TASKS);
  await page.waitForLoadState("networkidle");
  expect(relayed).toEqual([]);
  await idInput(page, "project").click();
  await expect(page.getByRole("button", { name: "Workspace: choose" })).toBeVisible();
  await expect.poll(() => relayed).toEqual(["getWorkspaces"]);
});

test("works by keyboard alone, and returns to the input", async ({ page }) => {
  await saveToken(page);
  await page.addInitScript(() => localStorage.setItem("asana-api-client:v1:lookup:workspace", '"1"'));
  await open(page, TASKS);
  await idInput(page, "assignee").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("searchbox", { name: "Search users" })).toBeFocused();
  await page.keyboard.type("bob");
  await expect(page.getByRole("option", { name: /Ann/ })).toBeHidden();
  await expect(page.getByRole("option", { name: /Bob Builder/ })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(idInput(page, "assignee")).toContainText("Bob Builder 8");
  await expect(idInput(page, "assignee")).toBeFocused();
});

test("choosing several keeps the panel open until Escape", async ({ page }) => {
  await saveToken(page);
  await page.addInitScript(() => localStorage.setItem("asana-api-client:v1:lookup:workspace", '"1"'));
  await open(page, "/endpoints/tasks/searchTasksForWorkspace");
  await idInput(page, "assignee.any").first().click();
  await page.getByRole("option", { name: /Ann Tester/ }).click();
  await page.getByRole("option", { name: /Bob Builder/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  const chosen = page.getByRole("grid", { name: "Assignee any, chosen" });
  await expect(chosen.getByRole("row")).toHaveText([/Ann Tester 7/, /Bob Builder 8/]);
});
