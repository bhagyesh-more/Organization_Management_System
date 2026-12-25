import { expect, test } from "@playwright/test";

test.describe("OMS public routes & template preview", () => {
  test("renders landing page and switches template packs dynamically", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Organization Management System" })).toBeVisible();
    await expect(page.getByText("Committees", { exact: true })).toBeVisible();

    await page.getByRole("tab", { name: /NGO \/ Community Group/i }).click();
    await expect(page.getByText("Chapters", { exact: true })).toBeVisible();
    await expect(page.getByText("Field Work", { exact: true }).first()).toBeVisible();

    await page.getByRole("tab", { name: /Research Group \/ Lab/i }).click();
    await expect(page.getByText("Working Groups", { exact: true })).toBeVisible();
  });

  test("renders login and signup forms", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /Sign in/i })).toBeVisible();

    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: /Create your account/i })).toBeVisible();
  });

  test("handles invalid verification token without leaking data", async ({ page }) => {
    await page.goto("/verify/invalid-token-00000000000000");
    await expect(page.getByRole("heading", { name: /Proof link not found/i })).toBeVisible();
  });
  test("renders without horizontal overflow on mobile viewport (390x844)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ["/", "/login", "/signup"]) {
      await page.goto(route);
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflows, `Horizontal overflow detected on ${route}`).toBe(false);
    }
  });
});

test.describe("Auth redirects & API security guards", () => {
  test("redirects unauthenticated workspace routes to login", async ({ request }) => {
    const res = await request.get("/org/demo/dashboard", { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers()["location"]).toContain("/login?next=%2Forg%2Fdemo%2Fdashboard");
  });

  test("returns JSON 401/400 on protected and invalid API endpoints", async ({ request }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    expect((await health.json()).status).toBe("ok");

    const pubNoToken = await request.get("/api/public/v1/demo/announcement");
    expect(pubNoToken.status()).toBe(401);

    const pubForbiddenType = await request.get("/api/public/v1/demo/tasks");
    expect(pubForbiddenType.status()).toBe(400);

    const exportNoAuth = await request.get("/api/orgs/demo/export");
    expect(exportNoAuth.status()).toBe(401);

    const csvNoAuth = await request.get("/api/orgs/demo/contributions/export");
    expect(csvNoAuth.status()).toBe(401);

    const assistantNoAuth = await request.post("/api/orgs/demo/assistant", {
      data: { question: "policies" },
    });
    expect(assistantNoAuth.status()).toBe(401);
  });
});
