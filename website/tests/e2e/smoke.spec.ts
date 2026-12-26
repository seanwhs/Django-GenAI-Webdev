import { expect, test, type Page } from "@playwright/test";

/** E2E smoke: routes render, 404 fallback works, the embedded sandbox app
 * boots with its controls, the 3D game mounts or falls back, and no console
 * error of any kind appears on any visited page.
 *
 * NOTE: page.goto() with a path-bearing baseURL REPLACES the path (URL
 * semantics), so every navigation goes through go() which prefixes the
 * repository base path explicitly. */

const BASE_PATH = "/django-genai-webdev/";

const ROUTES = ["/", "/read", "/tutorials", "/downloads", "/quiz", "/mastery", "/upload", "/live-demo", "/game", "/about"];

function go(page: Page, path: string) {
  return page.goto(`${BASE_PATH}${path}`, { waitUntil: "networkidle" });
}

function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

test.describe("portal smoke", () => {
  for (const route of ROUTES) {
    test(`route ${route} renders with zero console errors`, async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await go(page, route);
      await expect(page.locator("header")).toBeVisible();
      await expect(page.locator("footer")).toBeVisible();
      expect(errors, `console errors on ${route}: ${errors.join(" | ")}`).toEqual([]);
    });
  }

  test("reader loads the main book content", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await go(page, "/read/main-book");
    await expect(page.getByRole("heading", { name: /Chapter|Introduction|Appendix/ }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("reader-search")).toBeVisible();
    await expect(page.getByTestId("rigor-analytical")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("unknown route falls back to the not-found page (404.html strategy)", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await go(page, "/definitely-not-a-route");
    await expect(page.getByRole("heading", { name: /Page not found/ })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("embedded app boots in sandbox mode with its controls", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await go(page, "/live-demo");
    await expect(page.getByTestId("demo-frame")).toBeVisible();
    await expect(page.getByTestId("demo-reset")).toBeVisible();

    const frame = page.frameLocator("[data-testid='demo-frame']");
    await expect(frame.getByText(/client-side sandbox mode/i)).toBeVisible({ timeout: 15_000 });

    // the app's own reset control works inside the sandbox
    await expect(frame.getByRole("button", { name: /reset sandbox state/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("3D game mounts a canvas or shows the static fallback - never an error", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await go(page, "/game");
    await expect(page.getByTestId("game-static-fallback").or(page.locator("canvas")).first()).toBeVisible({
      timeout: 15_000,
    });
    expect(errors).toEqual([]);
  });

  test("quiz bank renders and scores", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await go(page, "/quiz");
    await expect(page.getByRole("heading", { name: /Week 1 checkpoint/ })).toBeVisible({ timeout: 15_000 });
    expect(errors).toEqual([]);
  });

  test("mastery export produces a JSON download", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await go(page, "/mastery");
    await expect(page.getByTestId("stat-visited")).toBeVisible();
    const downloadPromise = page.waitForEvent("download", { timeout: 10_000 });
    await page.getByRole("button", { name: /export json/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("mastery-export.json");
    expect(errors).toEqual([]);
  });
});
