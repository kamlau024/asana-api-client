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

export { expect };
