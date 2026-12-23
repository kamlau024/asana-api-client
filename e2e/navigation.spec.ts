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
