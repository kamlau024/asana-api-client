import { expect, open, saveToken, test } from "./fixtures";

test("save a token, find an endpoint, run it, filter the response and copy the curl command", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("link", { name: "Settings" }).first().click();
  await page.getByLabel("Personal Access Token").fill("test-token-1234");
  await page.getByRole("button", { name: /^Save/ }).click();

  await page.getByRole("searchbox", { name: "Filter API resources" }).fill("get multiple projects");
  await page.getByRole("row", { name: /^Get multiple projects/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Get multiple projects" })).toBeVisible();

  await page
    .getByRole("textbox", { name: /workspace/ })
    .first()
    .fill("123");
  await page.getByRole("button", { name: "Get multiple projects" }).click();
  await expect(page.getByRole("status")).toContainText("200 OK");
  await expect(page.getByText("x-asana-api-version")).toBeVisible();

  await page.getByRole("searchbox", { name: "Filter response rows" }).fill("zelda");
  await expect(page.getByText("1 matching row")).toBeVisible();
  await expect(page.getByRole("table", { name: "data 100 · Project 100" })).toBeVisible();

  await page.getByRole("button", { name: "Copy curl command" }).click();
  const curl = await page.evaluate(() => navigator.clipboard.readText());
  expect(curl).toContain("workspace=123");
  expect(curl).toContain("$ASANA_TOKEN");
  expect(curl).not.toContain("test-token-1234");
});

test("a rejected token shows Asana's error", async ({ page }) => {
  await saveToken(page, "invalid-token");
  await open(page, "/endpoints/projects/getProjects");
  await page.getByRole("button", { name: "Get multiple projects" }).click();
  await expect(page.getByRole("status")).toContainText("401 Unauthorized");
  await expect(page.getByRole("alert").filter({ hasText: "Not Authorized" })).toBeVisible();
});

test("creating sends the typed body", async ({ page }) => {
  await saveToken(page);
  await open(page, "/endpoints/tasks/createTask");
  const body = page.getByRole("group", { name: "Request body", exact: true });
  await body.getByRole("textbox", { name: /^Name name/ }).fill("Buy milk");
  await page.getByRole("button", { name: "Create a task" }).click();
  await expect(page.getByRole("status")).toContainText("201 Created");
  await expect(page.getByRole("region", { name: "request body" })).toContainText('"name": "Buy milk"');
});

test("deleting asks first", async ({ page }) => {
  await saveToken(page);
  await open(page, "/endpoints/tasks/deleteTask");
  await page.getByRole("textbox", { name: /task_gid/ }).fill("555");
  await page.getByRole("button", { name: "Delete a task" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("555");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();
  await expect(page.getByRole("status")).toBeHidden();

  await page.getByRole("button", { name: "Delete a task" }).click();
  await page.getByRole("button", { name: "Yes, send DELETE" }).click();
  await expect(page.getByRole("status")).toContainText("200 OK");
});

test("uploading a file", async ({ page }) => {
  await saveToken(page);
  await open(page, "/endpoints/attachments/createAttachmentForObject");
  await page.locator('input[type="file"]').setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: Buffer.from("not really a photo"),
  });
  await page.getByRole("button", { name: /^Upload/ }).click();
  await expect(page.getByRole("status")).toContainText("200 OK");
  await expect(page.getByRole("region", { name: "request body" })).toContainText("file: photo.png (18 bytes)");
});

test("inputs survive a reload", async ({ page }) => {
  await saveToken(page);
  await open(page, "/endpoints/tasks/getTask");
  await page.getByRole("textbox", { name: /task_gid/ }).fill("777");
  await page.reload();
  await expect(page.getByRole("textbox", { name: /task_gid/ })).toHaveValue("777");
});
