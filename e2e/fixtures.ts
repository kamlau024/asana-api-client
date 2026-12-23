import { expect, type Page, test as base } from "@playwright/test";

const TOKEN_KEY = "asana-api-client:v1:token";

/** Every test fails if the page logs an error, which includes content security policy violations. */
export const test = base.extend<{ noErrors: void }>({
  noErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        // The browser logs failed requests on its own; tests that cause them check the page instead.
        if (message.type() === "error" && !message.text().startsWith("Failed to load resource"))
          errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(String(error)));
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

/** Starts the page with a made-up token already saved. */
export async function saveToken(page: Page, token = "test-token-1234") {
  await page.addInitScript(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [TOKEN_KEY, token]);
}

/** Opens a page and waits until React has taken over, which is when the saved theme appears. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("banner").getByRole("radio", { checked: true })).toBeVisible();
}

/** The button of an input that takes an ID, by the API's name for the input. */
export const idInput = (page: Page, name: string) =>
  page.getByRole("button", { name: new RegExp(`^[^:]* ${name} (Search by|[^S])`) });

export async function pasteId(page: Page, name: string, id: string) {
  await idInput(page, name).click();
  await page
    .getByRole("searchbox", { name: /^Search/ })
    .last()
    .fill(id);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(idInput(page, name)).toContainText(id);
}

export { expect };
