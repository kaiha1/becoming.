import { test, expect } from "@playwright/test";
test("signed-out users encounter real Supabase auth gate on direct routes", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:3011/progress");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Create account" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(
    page.getByRole("heading", { name: "Reset password" }),
  ).toBeVisible();
});
test("device food, movement, hydration, check-in and milestones", async ({
  page,
}) => {
  page.on("dialog", (d) => d.accept());
  await page.goto("/");
  await page.getByRole("button", { name: "Log food" }).click();
  await page.getByLabel("Food name", { exact: true }).fill("Homemade harira");
  await page.getByRole("button", { name: "Save food" }).click();
  await expect(page.getByText("Homemade harira")).toBeVisible();
  await page.getByRole("link", { name: "Open food journal" }).click();
  await page.getByRole("button", { name: "Edit food" }).click();
  await page.getByLabel("Food name", { exact: true }).fill("Harira");
  await page.getByRole("button", { name: "Save food" }).click();
  await page.getByRole("button", { name: "Save favourite food" }).click();
  await page.getByRole("button", { name: "Delete food", exact: true }).click();
  await expect(page.getByText("Harira", { exact: true })).toHaveCount(1);
  await page.goto("/movement");
  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByLabel("Activity name").fill("Evening walk");
  await page.getByLabel("Duration").fill("23");
  await page.getByRole("button", { name: "Save movement" }).click();
  await page.getByRole("button", { name: "Edit movement" }).click();
  await page.getByLabel("Duration").fill("25");
  await page.getByRole("button", { name: "Save movement" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Delete movement" }).click();
  await expect(page.getByText("Evening walk", { exact: true })).toHaveCount(0);
  await page.goto("/hydration");
  await page.getByRole("button", { name: "250 ml", exact: true }).click();
  await page.reload();
  await expect(page.getByText("250 ml logged", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Edit water" }).click();
  await page.getByLabel("Water (ml)").fill("350");
  await page.getByRole("button", { name: "Save water" }).click();
  await page.getByRole("button", { name: "Delete water" }).click();
  await expect(
    page.getByText("0 ml logged · 250 ml per glass", { exact: true }),
  ).toBeVisible();
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Complete check-in" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Unmark check-in" }).click();
  await expect(
    page.getByRole("button", { name: "Complete check-in" }),
  ).toBeVisible();
  await page.goto("/progress");
  await page.getByRole("button", { name: "Add milestone" }).click();
  await page.getByLabel("Title").fill("Review my journal");
  await page.getByRole("button", { name: "Save milestone" }).click();
  await page.goto("/");
  await expect(
    page.getByText(/Review my journal · 0 days remaining/),
  ).toBeVisible();
});
test("desktop and mobile layouts fit the viewport", async ({ page }) => {
  for (const [width, height] of [
    [1440, 1000],
    [390, 844],
    [320, 700],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Daily overview" }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    if (width > 320)
      await page.screenshot({
        path: "docs/" + (width === 390 ? "mobile" : "desktop") + ".png",
        fullPage: true,
      });
    await page
      .getByRole("link", {
        name: width < 781 ? "Water" : "Hydration",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("heading", { name: "Daily water entries" }),
    ).toBeVisible();
  }
});
import AxeBuilder from "@axe-core/playwright";
test("overview and food dialog pass automated accessibility checks", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Daily overview" }),
  ).toBeVisible();
  for (const editor of [false, true]) {
    if (editor) await page.getByRole("button", { name: "Log food" }).click();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      results.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
  }
});
