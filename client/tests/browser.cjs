const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright-core");
(async () => {
  const { preview } = await import("vite");
  const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
  const url = server.resolvedUrls.local[0];
  let browser;
  try {
    browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL || "msedge",
      headless: true,
    });
    const p = await browser.newPage({
      permissions: ["clipboard-read", "clipboard-write"],
    });
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    p.on("request", (r) => {
      if (!r.url().startsWith(url) && !r.url().startsWith("blob:"))
        errors.push(r.url());
    });
    const click = (s) => p.locator(s).first().click();
    const btn = (name) => p.getByText(name, { exact: true }).first().click();
    const visit = async (h) => {
      await p.evaluate((h) => {
        history.pushState({}, "", h === "home" ? "/" : "/" + h);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }, h);
      await p.waitForTimeout(100);
    };
    await p.goto(url);
    await p.waitForSelector("h1");
    await p.evaluate(() => document.fonts.ready);
    fs.mkdirSync("tests/screens", { recursive: true });
    for (const width of [320, 390, 768, 912, 1024, 1440]) {
      await p.setViewportSize({ width, height: 950 });
      for (const route of [
        "home",
        "campus",
        "placement",
        "search",
        "privacy",
        "copyright",
        "contact",
        "placement/coding-dsa",
        "campus/computer-engineering",
      ]) {
        await visit(route);
        if (await p.evaluate(() => document.body.scrollWidth > innerWidth))
          errors.push("Overflow " + width + " " + route);
        if (
          (width === 390 || width === 1440) &&
          ["home", "campus", "placement"].includes(route)
        )
          await p.screenshot({
            path: "tests/screens/" + route + width + ".jpg",
            quality: 78,
          });
      }
    }
    console.log("Viewport checks", errors);
    await visit("home");
    await p.fill("[name=query]", "DBMS");
    await click(".search button");

    await p.waitForURL("**/search?q=DBMS");
    await visit("campus");
    assert.equal(await p.getByText("New department").count(), 0);
    assert.equal(await p.locator(".delete-material").count(), 0);
    await btn("Computer Engineering");
    await p.waitForURL("**/campus/computer-engineering");
    await click("#account");
    await btn("Sign up");
    await p.waitForSelector(".signup-fields");
    await p.locator(".entry-switch a").click();
    await p.waitForSelector(".signin-fields");
    await visit("user-management");
    assert.equal(await p.locator(".user-record").count(), 0);
    assert.deepEqual(errors, []);
    console.log("Guest navigation and sign-up page passed");
  } finally {
    await browser?.close();
    server.httpServer.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
