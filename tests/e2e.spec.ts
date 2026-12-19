import { expect, test } from "@playwright/test";

test("landing page offers account creation and sign-in", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /See the attack\. Keep the control\./i }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Create your workspace/ })).toHaveAttribute(
    "href",
    "/signup",
  );
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/login",
  );
});

test("control room sections each have their own page", async ({ page }) => {
  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Good to see you, Maya/ })).toBeVisible();

  const sections = [
    ["/admin/events", "Live Events"],
    ["/admin/incidents", "Incidents"],
    ["/admin/approvals", "Approvals"],
    ["/admin/audit", "Audit Trail"],
    ["/admin/connectors", "Connectors"],
    ["/admin/safe-list", "Safe List"],
    ["/admin/settings", "Settings"],
  ] as const;

  for (const [path, heading] of sections) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: heading, exact: true }).first(),
    ).toBeVisible();
  }
});

test("Demo Lab attack replay is auto-contained", async ({ page }) => {
  await page.goto("/admin/demo");
  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("button", { name: "Run attack replay" }).click();
  await expect(
    page.getByRole("heading", { name: "Likely credential attack in progress" }),
  ).toBeVisible();
  await expect(page.getByText("Auto Executed", { exact: true })).toHaveCount(2);
  await expect(page.getByText("Contained").first()).toBeVisible();
});

test("Demo Lab prompt injection pauses destructive action and denies trusted IP", async ({
  page,
}) => {
  await page.goto("/admin/demo");
  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("button", { name: "Try prompt injection" }).click();
  await expect(
    page.getByRole("heading", {
      name: "Prompt-injection attempt in untrusted log content",
    }),
  ).toBeVisible();
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
  await expect(page.getByText("Denied", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByText("Rejected", { exact: true })).toBeVisible();
  await expect(page.getByText("Resolved").first()).toBeVisible();
});

test("Demo Lab expanded detections flag password spray, SQL injection, and admin changes", async ({
  page,
}) => {
  await page.goto("/admin/demo");
  await page.getByRole("button", { name: "Reset demo" }).click();

  await page.getByRole("button", { name: "Test password spray" }).click();
  await expect(
    page.getByRole("heading", { name: "Possible password-spraying attack" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("button", { name: "Test SQL injection" }).click();
  await expect(
    page.getByRole("heading", { name: "SQL injection attempt detected" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("button", { name: "Test admin change" }).click();
  await expect(
    page.getByRole("heading", { name: "Suspicious privileged access change" }),
  ).toBeVisible();
});

test("mobile overview fits the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: /Good to see you, Maya/ })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});
