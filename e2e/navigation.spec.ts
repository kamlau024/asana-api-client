import { expect, open, test } from "./fixtures";

test("the panel keeps its size, open groups and theme after a reload", async ({ page }) => {
  await open(page, "/");
  const handle = page.getByRole("separator");
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, 400);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 100, 400, { steps: 5 });
  await page.mouse.up();
  const width = await handle.getAttribute("aria-valuenow");
  expect(Number(width)).toBeGreaterThan(350);

  await page.getByRole("row", { name: /^Jobs/ }).click();
  await page.getByRole("radio", { name: /dark/i }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(handle).toHaveAttribute("aria-valuenow", width!);
  await expect(page.getByRole("row", { name: /Get a job by id/ })).toBeVisible();
});

test("the panel can be hidden and shown", async ({ page }) => {
  await open(page, "/");
  const title = page.getByRole("heading", { name: "API Resources" });
  await expect(title).toBeVisible();
  const toggle = page.getByRole("banner").getByRole("button").first();
  await toggle.click();
  await expect(title).toBeHidden();
  await toggle.click();
  await expect(title).toBeVisible();
});

test("opening an endpoint directly shows it in the list", async ({ page }) => {
  await open(page, "/endpoints/workspaces/getWorkspaces");
  await expect(page.locator('[aria-current="page"]')).toBeInViewport();
});

test("addresses that do not exist are not found", async ({ page }) => {
  for (const path of ["/endpoints/tasks/nope", "/endpoints/projects/getTask"]) {
    expect((await page.goto(path))!.status()).toBe(404);
  }
});

test("pages carry security headers", async ({ request }) => {
  const headers = (await request.get("/endpoints/tasks/getTask")).headers();
  expect(headers["content-security-policy"]).toContain("connect-src 'self'");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).not.toContain("unsafe-eval");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["x-content-type-options"]).toBe("nosniff");
});

test("pinned groups move to the top, survive a reload and can be cleared", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("button", { name: "Pin Tasks", exact: true }).click();
  await page.getByRole("button", { name: "Pin Jobs", exact: true }).click();
  const pinned = page.getByRole("region", { name: "Pinned" });
  await expect(pinned.getByRole("row")).toHaveText([/Jobs/, /Tasks/]);
  await page.reload();
  await expect(pinned.getByRole("row")).toHaveText([/Jobs/, /Tasks/]);
  await pinned.getByRole("button", { name: "Pin Jobs" }).click();
  await expect(pinned.getByRole("row")).toHaveText([/Tasks/]);
  await pinned.getByRole("button", { name: "Clear pinned groups" }).click();
  await expect(pinned).toBeHidden();
  await expect(page.getByRole("button", { name: "Pin Tasks", exact: true })).toHaveAttribute("aria-pressed", "false");
});

test("pinning by keyboard keeps the focus on the group", async ({ page }) => {
  await open(page, "/");
  const pin = page.getByRole("button", { name: "Pin Agents", exact: true });
  await page.getByRole("row", { name: /^Access requests/ }).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowLeft");
  await expect(pin).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByRole("region", { name: "Pinned" }).getByRole("row")).toHaveCount(1);
  await expect(pin).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByRole("region", { name: "Pinned" })).toBeHidden();
  await expect(pin).toBeFocused();
});
