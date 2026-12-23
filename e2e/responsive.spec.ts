import { expect, idInput, open, saveToken, test } from "./fixtures";

test.use({ viewport: { width: 375, height: 812 } });

test("the list opens as a drawer and closes after choosing", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByRole("searchbox", { name: "Filter API resources" })).toBeHidden();
  await page.getByRole("banner").getByRole("button").first().click();
  await page.getByRole("searchbox", { name: "Filter API resources" }).fill("getTask");
  await page.getByRole("row", { name: /^Get a task,/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Get a task" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Filter API resources" })).toBeHidden();
});

for (const width of [320, 375]) {
  test(`nothing in the header overlaps at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await open(page, "/");
    const banner = page.getByRole("banner");
    const name = (await banner.getByText("Asana API Client").boundingBox())!;
    const theme = (await banner.getByRole("radiogroup").boundingBox())!;
    const settings = (await banner.getByRole("link", { name: "Settings" }).boundingBox())!;
    expect(name.x + name.width).toBeLessThanOrEqual(theme.x);
    expect(theme.x + theme.width).toBeLessThanOrEqual(settings.x);
    expect(settings.x + settings.width).toBeLessThanOrEqual(width);
  });
}

const PAGES = [
  "/",
  "/settings",
  "/endpoints/tasks/createTask",
  "/endpoints/tasks/searchTasksForWorkspace",
  "/endpoints/batch-api/createBatchRequest",
  "/endpoints/attachments/createAttachmentForObject",
  "/endpoints/custom-fields/createCustomField",
  "/endpoints/projects/getProjects",
];
for (const path of PAGES) {
  test(`${path} does not scroll sideways`, async ({ page }) => {
    await open(page, path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await sidewaysOverflow(page)).toBe(0);
  });
}

test("results do not scroll the page sideways", async ({ page }) => {
  await saveToken(page);
  await open(page, "/endpoints/projects/getProjects");
  await page.getByRole("button", { name: "Get multiple projects" }).click();
  await expect(page.getByRole("status")).toBeInViewport();
  expect(await sidewaysOverflow(page)).toBe(0);
});

test("an open picker fits a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await saveToken(page);
  await open(page, "/endpoints/tasks/getTasks");
  await idInput(page, "section").click();
  await page.getByRole("button", { name: "Workspace: choose" }).click();
  await page.getByRole("option", { name: /Acme/ }).click();
  await expect(page.getByRole("button", { name: "Workspace: Acme" })).toBeVisible();
  const panel = (await page.getByRole("dialog", { name: "Choose a section" }).boundingBox())!;
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(320);
  expect(await sidewaysOverflow(page)).toBe(0);
});

/** How far the document or the main area can scroll sideways. */
const sidewaysOverflow = (page: import("@playwright/test").Page) =>
  page.evaluate(() =>
    Math.max(...[document.documentElement, document.querySelector("main")!].map((e) => e.scrollWidth - e.clientWidth)),
  );
