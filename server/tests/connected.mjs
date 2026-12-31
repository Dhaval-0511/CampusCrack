import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../dist/app.js";
import express from "express";
import { chromium } from "../../client/node_modules/playwright-core/index.mjs";
import { resolve } from "node:path";
const prisma = new PrismaClient();
const ownerPassword = process.env.TEST_OWNER_PASSWORD;
delete process.env.TEST_OWNER_PASSWORD;
if (!ownerPassword)
  throw Error("Set TEST_OWNER_PASSWORD in the local process only.");
const username = "check-" + randomUUID().slice(0, 12),
  password = randomUUID();
const cancel = new Error("rollback");
let stage = "initialize";
async function test(tx) {
  const app = express();
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const db = new Proxy(tx, {
    get(target, k) {
      return k === "$transaction"
        ? (op) => (typeof op === "function" ? op(target) : Promise.all(op))
        : target[k];
    },
  });
  const api = createApp(db, origin);
  app.use("/api", (req, res, next) => {
    req.url = "/api" + req.url;
    api(req, res, next);
  });
  app.use(express.static(resolve("../client/dist")));
  app.get(/.*/, (_req, res) =>
    res.sendFile(resolve("../client/dist/index.html")),
  );
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = async (width) => {
      const p = await browser.newPage({ viewport: { width, height: 900 } });
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => console.log("Page error", e.name));
      p.on("response", (r) => {
        if (r.status() >= 400)
          console.log(r.status(), new URL(r.url()).pathname);
      });
      return p;
    };
    const admin = await page(1366),
      student = await page(390);
    const click = (p, label) =>
      p.getByText(label, { exact: true }).first().click();
    const submit = async (p) => {
      await p.locator("dialog form button.primary").click();
      await p.locator("dialog").waitFor({ state: "hidden" });
    };
    const req = (p, url, method = "GET", body) =>
      p.evaluate(
        async (args) => {
          const r = await fetch("/api/" + args.url, {
            method: args.method,
            headers: { "Content-Type": "application/json" },
            body: args.body ? JSON.stringify(args.body) : undefined,
          });
          return {
            code: r.status,
            data: r.headers.get("content-type")?.includes("json")
              ? await r.json()
              : null,
          };
        },
        { url, method, body },
      );
    stage = "owner login";
    await admin.goto(origin);
    await admin.click("#account");
    await admin.fill("[name=username]", "Dhaval");
    await admin.fill("[name=password]", ownerPassword);
    await admin.click(".signin-fields button.primary");
    await admin.getByText("Admin", { exact: true }).waitFor();
    await admin.click("#account");
    await click(admin, "User Management");
    await admin.getByText("@dhaval", { exact: false }).first().waitFor();
    const owner = (await req(admin, "auth/me")).data.user;
    assert.equal(owner.isOwner, true);
    assert.equal(
      (
        await req(admin, "admin/users/" + owner.id, "PATCH", {
          status: "BLOCKED",
        })
      ).code,
      403,
    );
    stage = "file create";
    await admin.goto(origin + "/placement/aptitude");
    await click(admin, "Add file");
    await admin.fill("[name=title]", "Live check " + username);
    await admin.setInputFiles("[type=file]", {
      name: "material.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Campus test"),
    });
    await submit(admin);
    const item = await tx.item.findFirstOrThrow({
      where: { title: "Live check " + username },
    });
    console.log("Owner login, protected owner and upload passed");
    stage = "guest restrictions";
    await student.goto(origin + "/placement/aptitude");
    await student.getByText(item.title, { exact: true }).waitFor();
    assert.equal(
      (await req(student, "items/" + item.id + "/download", "POST")).code,
      401,
    );
    assert.equal((await req(student, "saved/" + item.id, "PUT")).code, 401);
    await student.locator('.list [aria-label="Save resource"]').first().click();
    await click(student, "Sign up");
    stage = "registration";
    await student.fill("[name=name]", "Connection check");
    await student.fill("[name=username]", username);
    await student.fill("[name=password]", password);
    await student.fill("[name=confirm]", password);
    await click(student, "Create account");
    await student.getByText("Account", { exact: true }).waitFor();
    const u = (await req(student, "auth/me")).data.user;
    assert.equal(u.role, "STUDENT");
    assert.equal((await req(student, "admin/users")).code, 403);
    assert.equal(
      (await req(student, "admin/items/" + item.id, "DELETE")).code,
      403,
    );
    assert.equal(await student.locator(".delete-material").count(), 0);
    stage = "bookmark and download";
    await student.locator('.list [aria-label="Save resource"]').first().click();
    await student.waitForSelector('[aria-label="Unsave resource"]');
    await student.goto(origin + "/saved");
    await student.getByText(item.title, { exact: true }).waitFor();
    const [file] = await Promise.all([
      student.waitForEvent("download"),
      student.locator('.list [aria-label^="Download"]').first().click(),
    ]);
    const fs = await import("node:fs/promises");
    assert.equal(await fs.readFile(await file.path(), "utf8"), "Campus test");
    console.log(
      "Guest gates, registration, bookmark reload and exact file bytes passed",
    );
    stage = "user management";
    await admin.goto(origin + "/user-management");
    admin.on("dialog", (d) => d.accept());
    await admin.getByLabel("Role for " + username).selectOption("ADMIN");
    await admin.waitForFunction(
      (name) =>
        document.querySelector('[aria-label="Role for ' + name + '"]')
          ?.value === "ADMIN",
      username,
    );
    assert.equal((await req(student, "auth/me")).data.user, null);
    const login = () =>
      req(student, "auth/login", "POST", { username, password });
    assert.equal((await login()).data.user.role, "ADMIN");
    assert.equal((await req(student, "admin/users")).code, 403);
    const change = (data) => req(admin, "admin/users/" + u.id, "PATCH", data);
    assert.equal(
      (await change({ role: "STUDENT", status: "BLOCKED" })).code,
      200,
    );
    assert.equal((await login()).code, 403);
    await change({ status: "INACTIVE" });
    assert.equal((await login()).code, 403);
    await change({ status: "ACTIVE" });
    assert.equal((await login()).data.user.role, "STUDENT");
    assert.equal((await req(student, "auth/logout", "POST")).code, 204);
    assert.equal((await req(student, "saved")).code, 401);
    console.log(
      "Promotion, owner-only controls, revocation, blocking, inactive, reactivation and logout passed",
    );
    stage = "contact and deletion";
    assert.equal(
      (
        await req(student, "contact", "POST", {
          name: "Check",
          email: "test@example.org",
          message: username,
        })
      ).code,
      201,
    );
    assert.equal(
      (await req(admin, "admin/messages")).data.data[0].message,
      username,
    );
    stage = "delete one file only";
    const other = await tx.item.create({
      data: {
        folderId: item.folderId,
        title: "Keep " + username,
        kind: "NOTE",
        body: "Keep this note",
        noteType: "GENERAL",
        source: "Test",
      },
    });
    await admin.goto(origin + "/search?q=" + username);
    const button = admin.getByRole("button", {
      name: "Delete " + item.title,
      exact: true,
    });
    admin.removeAllListeners("dialog");
    admin.once("dialog", async (d) => {
      assert.ok(d.message().includes(item.title));
      await d.dismiss();
    });
    await button.click();
    assert.equal(await tx.item.count({ where: { id: item.id } }), 1);
    admin.once("dialog", async (d) => {
      assert.ok(d.message().includes(item.title));
      await d.accept();
    });
    await button.click();
    await button.waitFor({ state: "hidden" });
    await admin.getByText(other.title, { exact: true }).waitFor();
    assert.equal(await tx.item.count({ where: { id: other.id } }), 1);
    assert.equal(await tx.savedItem.count({ where: { itemId: item.id } }), 0);
    assert.equal(await tx.storedFile.count({ where: { id: item.fileId } }), 0);
    assert.equal(
      await tx.auditLog.count({
        where: { targetId: item.id, action: "ITEM_DELETE" },
      }),
      1,
    );
    assert.equal(
      await tx.fileContent.count({ where: { fileId: item.fileId } }),
      0,
    );
    console.log("Inbox, deletion and file cleanup passed");
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
  throw cancel;
}
try {
  await prisma.$transaction(test, { timeout: 240000, maxWait: 20000 });
} catch (e) {
  if (e !== cancel) {
    console.error(
      "Check failed at",
      stage,
      e.code || e.name,
      e.stack
        ?.split("\n")
        .find((l) => l.includes("connected.mjs"))
        ?.slice(-55),
    );
    process.exitCode = 1;
  }
} finally {
  assert.equal(await prisma.user.count({ where: { username } }), 0);
  await prisma.$disconnect();
  console.log("Rollback checked");
}
