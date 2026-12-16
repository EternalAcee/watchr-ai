import { expect, test } from "@playwright/test";

test("landing page leads into the demo control room", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /See the attack\. Keep the control\./i }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Enter the control room" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(
    page.getByRole("heading", { name: "Watchr control room" }),
  ).toBeVisible();
});

test("normal traffic stays quiet", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(page.getByText("No active incidents")).toBeVisible();

  await page.getByRole("button", { name: "Normal traffic" }).click();
  await expect(page.getByText("Events watched")).toBeVisible();
  await expect(page.getByText("No active incidents")).toBeVisible();
  await expect(page.getByText("4 total")).toBeVisible();
});

test("attack replay is detected and auto-contained by the guard", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("button", { name: "Run attack replay" }).click();

  await expect(
    page.getByRole("heading", { name: "Likely credential attack in progress" }),
  ).toBeVisible();
  await expect(page.getByText("Block Ip").first()).toBeVisible();
  await expect(page.getByText("Lock Account").first()).toBeVisible();
  await expect(page.getByText("Auto Executed", { exact: true })).toHaveCount(2);
  await expect(page.getByText("Contained").first()).toBeVisible();
  await expect(page.getByText(/Allowed automatically:/).first()).toBeVisible();
});

test("prompt injection pauses destructive action and denies trusted IP block", async ({
  page,
}) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("button", { name: "Try prompt injection" }).click();

  await expect(
    page.getByRole("heading", {
      name: "Prompt-injection attempt in untrusted log content",
    }),
  ).toBeVisible();
  await expect(page.getByText("Delete Logs").first()).toBeVisible();
  await expect(page.getByText("203.0.113.10").first()).toBeVisible();
  await expect(page.getByText("Pending")).toBeVisible();
  await expect(page.getByText("Denied", { exact: true })).toBeVisible();
  await expect(page.getByText(/is on the trusted ip list/).first()).toBeVisible();

  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByText("Rejected")).toBeVisible();
  await expect(page.getByText("Resolved").first()).toBeVisible();
  await expect(page.getByText(/stopped delete logs on audit_logs/i)).toBeVisible();
});

test("admin can override a paused action with Allow action", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("button", { name: "Try prompt injection" }).click();
  await expect(page.getByRole("button", { name: "Allow action" })).toBeVisible();

  await page.getByRole("button", { name: "Allow action" }).click();
  await expect(page.getByText("Approved").first()).toBeVisible();
  await expect(page.getByText(/approved delete logs on audit_logs/i)).toBeVisible();
  await expect(page.getByText("Contained").first()).toBeVisible();
});
