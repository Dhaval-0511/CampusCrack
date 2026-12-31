const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(10000);
    p.on("pageerror", (e) => console.log(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url());
    });
    await p.goto("http://127.0.0.1:5174/placement/aptitude");
    await p.click("#account");
    await p.waitForSelector(".signin-fields");
    await p.evaluate(() => document.fonts.ready);
    await p.locator(".entry-art .campus-main").evaluate((el) => el.decode());
    const settle = () =>
      p.evaluate(() =>
        Promise.all(
          document.getAnimations().map((a) => a.finished.catch(() => null)),
        ),
      );
    for (const width of [1280, 390, 320, 768, 960]) {
      await p.setViewportSize({ width, height: width === 390 ? 844 : 840 });
      for (const name of ["login", "register"]) {
        await settle();
        const layout = await p.evaluate(() => {
          const rect = (s) => document.querySelector(s).getBoundingClientRect();
          return {
            art: rect(".entry-art").x,
            form: rect("form").x,
            overflow: document.body.scrollWidth > innerWidth,
          };
        });
        assert.equal(layout.overflow, false);
        if (width > 760)
          assert.equal(layout.art < layout.form, name === "login");
        if ([1280, 390, 768].includes(width))
          await p.screenshot({
            path: "tests/screens/" + name + width + ".jpg",
            quality: 85,
            fullPage: true,
          });
        await p.locator(".entry-switch a").click();
        await p.waitForURL("**/" + (name === "login" ? "register" : "login"));
        assert.ok(
          await p.evaluate(() =>
            document
              .getAnimations()
              .some((a) => a.transitionProperty === "transform"),
          ),
        );
      }
    }
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.locator(".entry-switch a").click();
    await p.waitForSelector(".signup-fields");
    assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
    await p.fill("[name=name]", "Student");
    await p.fill("[name=username]", "student-one");
    await p.fill("[name=password]", "example value");
    await p.fill("[name=confirm]", "different example");
    await p.click(".entry-submit");
    await p.waitForSelector("[role=alert]");
    await p.locator(".entry-switch a").click();
    await p.waitForSelector(".signin-fields");
    await p.click('button[aria-label="Show password"]');
    assert.equal(await p.getAttribute("[name=password]", "type"), "text");
    // Check the UI without submitting real credentials.
    let submitted = [];
    await p.route("**/api/auth/login", async (route) => {
      submitted.push(route.request().method());
      await route.fulfill({ json: {} });
    });
    await p.fill("[name=username]", "testuser");
    await p.fill("[name=password]", "mocked-login");
    await p.click(".entry-submit");
    await p.waitForURL("**/placement/aptitude");
    assert.deepEqual(submitted, ["POST"]);
    console.log("Auth page and transition checks passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.log(e);
  process.exitCode = 1;
});
