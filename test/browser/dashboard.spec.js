import { test as base, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { startDashboard } from "../helpers.js";

// Each test owns a fresh simulated vehicle; no .env or real car is ever used.
const test = base.extend({
  dashboard: async ({ page }, use) => {
    const { app, base: url } = await startDashboard({ MOCK: "1" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url);
    await expect(page.locator(".vehicle-hero")).toBeVisible();
    await use(url);
    await app.stop();
    expect(errors).toEqual([]);
  },
});

for (const width of [1440, 768, 390, 320]) {
  test(`all sections fit a ${width}px screen`, async ({ page, dashboard }) => {
    await page.setViewportSize({ width, height: 1000 });
    for (const view of [
      "home",
      "garage",
      "charging",
      "climate",
      "energy",
      "trip",
    ]) {
      await page.goto(`${dashboard}/#/${view}`);
      await expect(page.locator(`.view-${view}`)).toBeVisible();
      await expect(page.locator(`[data-view="${view}"]`)).toHaveAttribute(
        "aria-selected",
        "true",
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  });
}

for (const theme of ["light", "dark"]) {
  test(`all sections meet automated accessibility checks in ${theme} appearance`, async ({
    page,
    dashboard,
  }) => {
    test.setTimeout(120_000);
    if (theme === "dark")
      await page
        .getByRole("button", { name: "Switch to dark appearance" })
        .click();
    for (const view of [
      "home",
      "garage",
      "charging",
      "climate",
      "energy",
      "trip",
    ]) {
      await page.goto(`${dashboard}/#/${view}`);
      await expect(page.locator(`.view-${view}`)).toBeVisible();
      await page.emulateMedia({ reducedMotion: "reduce" });
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(results.violations, `${theme} ${view}`).toEqual([]);
    }
  });
}

test("vehicle commands require confirmation and update the activity feed", async ({
  page,
  dashboard,
}) => {
  const locked = page.locator('.control-tile[data-toggle="locked"]');
  await locked.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(locked).toHaveAttribute("aria-pressed", "true");
  await locked.click();
  await page.getByRole("button", { name: "Unlock", exact: true }).click();
  await expect(locked).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-activity]")).toContainText("Vehicle unlocked");
  await locked.click();
  await expect(locked).toHaveAttribute("aria-pressed", "true");
  await page.locator('.control-tile[data-toggle="frunk"]').click();
  await page.keyboard.press("Escape");
  await expect(
    page.locator('.control-tile[data-toggle="frunk"]'),
  ).toHaveAttribute("aria-pressed", "false");
  expect(
    (await (await page.request.get(`${dashboard}/api/state`)).json()).vehicle
      .frunk,
  ).toBe(false);
});

test("charge presets, slider, departure, climate and trips work through the API", async ({
  page,
  dashboard,
}) => {
  // Exercise the pending state even when the simulated backend responds instantly.
  await page.route("**/api/command", async route => {
    if (route.request().postDataJSON()?.command === "chargeLimit") {
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    await route.continue();
  });
  await page.getByRole("button", { name: "Trip · 100%" }).click();
  await expect(page.getByRole("slider", { name: "Charge limit" })).toHaveValue(
    "100",
  );
  await page.getByRole("button", { name: "Daily · 80%" }).click();
  await expect(page.getByRole("slider", { name: "Charge limit" })).toHaveValue(
    "80",
  );
  // The optimistic value can appear before the command settles. A disabled
  // range input cannot receive focus, so wait for the actual interactive state.
  await expect(page.getByRole("slider", { name: "Charge limit" })).toBeEnabled();
  await page.getByRole("slider", { name: "Charge limit" }).focus();
  await expect(page.getByRole("slider", { name: "Charge limit" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-limit-value]")).toHaveText("81%");
  await page.getByRole("button", { name: "Stop charging" }).click();
  await expect(
    page.getByRole("button", { name: "Start charging" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Plan your departure" }).click();
  await page.getByRole("switch", { name: "Scheduled departure" }).click();
  await page.locator("[data-departure-time]").fill("08:15");
  await page.locator("[data-departure-time]").blur();
  await expect
    .poll(
      async () =>
        (await (await page.request.get(`${dashboard}/api/state`)).json())
          .vehicle.departureTime,
    )
    .toBe("08:15");
  await page.getByRole("tab", { name: "Climate" }).click();
  await page
    .getByRole("button", { name: "Increase target temperature" })
    .click();
  await expect
    .poll(
      async () =>
        (await (await page.request.get(`${dashboard}/api/state`)).json())
          .vehicle.targetTemp,
    )
    .toBe(71);
  await page
    .getByRole("radiogroup", { name: "Driver seat heat" })
    .getByRole("radio", { name: "High" })
    .click();
  await expect(
    page
      .getByRole("radiogroup", { name: "Driver seat heat" })
      .getByRole("radio", { name: "High" }),
  ).toHaveAttribute("aria-checked", "true");
  const driverHigh = page
    .getByRole("radiogroup", { name: "Driver seat heat" })
    .getByRole("radio", { name: "High" });
  await expect(driverHigh).toBeEnabled();
  await driverHigh.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(
    page
      .getByRole("radiogroup", { name: "Driver seat heat" })
      .getByRole("radio", { name: "Med" }),
  ).toHaveAttribute("aria-checked", "true");
  await page.getByRole("tab", { name: "Trips" }).click();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Reset", exact: true })
    .click();
  await expect(page.locator('[data-bind="tripA"]')).toHaveText("0.0 mi");
});

test("failed commands roll back and expose an actionable error", async ({
  page,
  dashboard,
}) => {
  await page.route("**/api/command", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ message: "Vehicle is asleep. Try again shortly." }),
    }),
  );
  const slider = page.getByRole("slider", { name: "Charge limit" });
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-limit-value]")).toHaveText("80%");
  await expect(slider).toHaveValue("80");
  const sentry = page.locator('.control-tile[data-toggle="sentry"]');
  await sentry.click();
  await expect(sentry).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#toast")).toContainText("Vehicle is asleep");
  await expect(sentry).toHaveAttribute("aria-busy", "false");
});

test("keyboard navigation, dialogs and appearance survive navigation and reload", async ({
  page,
  dashboard,
}) => {
  await page.getByRole("tab", { name: "Overview" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".view-garage")).toBeVisible();
  await page.keyboard.press("End");
  await expect(page.locator(".view-trip")).toBeVisible();
  await page.locator(".skip-link").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#view")).toBeFocused();
  await expect(page.locator(".view-trip")).toBeVisible();
  await page.keyboard.press("h");
  await expect(page.locator(".view-home")).toBeVisible();
  await page.keyboard.press("?");
  await expect(page.locator("#shortcutsDialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#shortcutsDialog")).not.toBeVisible();
  await page.getByRole("button", { name: "Switch to dark appearance" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Alerts", exact: true }).click();
  await expect(page.locator("#alertsPanel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#alertsPanel")).not.toBeVisible();
});

test("missing telemetry stays unknown and unmapped controls cannot send commands", async ({
  page,
  dashboard,
}) => {
  await page.route("**/api/events", (route) => route.abort());
  const snapshot = await (
    await page.request.get(`${dashboard}/api/state`)
  ).json();
  snapshot.vehicle = Object.fromEntries(
    Object.keys(snapshot.vehicle).map((key) => [key, null]),
  );
  snapshot.source = "home-assistant";
  snapshot.connected = true;
  await page.route("**/api/state", (route) =>
    route.fulfill({ json: snapshot }),
  );
  const config = await (
    await page.request.get(`${dashboard}/api/config`)
  ).json();
  config.capabilities = {};
  await page.route("**/api/config", (route) => route.fulfill({ json: config }));
  let commands = 0;
  await page.route("**/api/command", (route) => {
    commands++;
    return route.abort();
  });
  await page.reload();
  await expect(page.locator('[data-bind="stripBattery"]')).toHaveText("—");
  await expect(page.locator('[data-bind="stripRange"]')).toHaveText("—");
  await expect(
    page.getByRole("slider", { name: "Charge limit" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Daily · 80%" }),
  ).toBeDisabled();
  await expect(
    page.locator('.control-tile[data-toggle="climate"]'),
  ).toHaveAttribute("aria-disabled", "true");
  expect(commands).toBe(0);
});

test('dashboard works behind a nested ingress proxy including commands and live events', async ({ page, dashboard }) => {
  const http = await import('node:http');
  const prefix = '/api/hassio_ingress/test-session/';
  const proxy = http.createServer((req, res) => {
    if (!req.url.startsWith(prefix)) { res.writeHead(404); res.end(); return; }
    const upstream = http.request(new URL(req.url.slice(prefix.length), dashboard + '/'), { method: req.method, headers: req.headers }, reply => {
      res.writeHead(reply.statusCode, reply.headers);
      reply.pipe(res);
    });
    upstream.on('error', () => { res.writeHead(502); res.end(); });
    res.on('close', () => upstream.destroy());
    req.pipe(upstream);
  });
  await new Promise(resolve => proxy.listen(0, '127.0.0.1', resolve));
  try {
    await page.goto(`http://127.0.0.1:${proxy.address().port}${prefix}`);
    await expect(page.locator('.vehicle-hero')).toBeVisible();
    await expect(page.locator('#connectionPill')).toHaveText('Demo');
    await page.getByRole('button', { name: 'Trip · 100%' }).click();
    await expect(page.getByRole('slider', { name: 'Charge limit' })).toHaveValue('100');
    await page.getByRole('tab', { name: 'Energy' }).click();
    await expect(page.locator('[data-bind="used24"]')).not.toHaveText('—');
  } finally {
    await page.goto('about:blank');
    proxy.closeAllConnections();
    await new Promise(resolve => proxy.close(resolve));
  }
});
