import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import { createApp } from "../src/app.js";
const origin = "http://127.0.0.1:5174";
const id = "8814e589-dd53-4578-8667-b24abf305c79";
const token = "a".repeat(64);
const cookie = "__Host-campus=" + token;
function mock(role = "STUDENT", expired = false) {
  const audit: string[] = [];
  const saved: string[] = [];
  const db = {
    session: {
      findUnique: ({ where }: { where: { tokenHash: string } }) => {
        assert.equal(
          where.tokenHash,
          createHash("sha256").update(token).digest("hex"),
        );
        return {
          expiresAt: new Date(Date.now() + (expired ? -5000 : 60000)),
          user: { id, role, status: "ACTIVE" },
        };
      },
    },
    folder: {
      findFirst: () => ({ id, kind: "ROOT", slug: "campus" }),
      create: () => ({ id }),
    },
    item: {
      findUnique: () => ({
        id,
        requiresLogin: true,
        url: "https://private.example",
      }),
      findMany: () => [{ id }],
      count: () => 1,
    },
    savedItem: {
      upsert: ({ create }: { create: { userId: string } }) =>
        saved.push(create.userId),
    },
    auditLog: {
      create: ({ data }: { data: { action: string } }) =>
        audit.push(data.action),
    },
    $transaction: (op: unknown) => (typeof op === "function" ? op(db) : op),
  };
  return {
    api: request(createApp(db as unknown as PrismaClient, origin)),
    audit,
    saved,
  };
}
test("health works with no persistent database; queries fail explicitly", async () => {
  const api = request(createApp(null, origin));
  await api
    .get("/api/health")
    .expect(200, { status: "ok", databaseConfigured: false });
  await api.get("/api/items").expect(503);
  await api.get("/api/auth/me").expect(200, { user: null });
});
test("pagination and body validation", async () => {
  const { api } = mock("ADMIN");
  for (const query of [
    "page=0",
    "limit=51",
    "page=1.5",
    "kind=not-a-kind",
    "unknown=true",
  ])
    await api.get("/api/items?" + query).expect(400);
  await api
    .get("/api/items?limit=1")
    .expect(200, { data: [{ id }], page: 1, limit: 1, total: 1 });
  await api
    .post("/api/admin/folders")
    .set("Origin", origin)
    .set("Cookie", cookie)
    .send({ name: "x", role: "ADMIN" })
    .expect(400);
});
test("guest cannot download, save or use admin routes", async () => {
  const { api } = mock();
  await api
    .post("/api/items/" + id + "/download")
    .set("Origin", origin)
    .expect(401);
  await api
    .put("/api/saved/" + id)
    .set("Origin", origin)
    .expect(401);
  await api.get("/api/admin/folders").expect(401);
});
test("no student admin access and no role override from headers", async () => {
  const { api } = mock();
  for (const route of ["folders", "items", "files/upload-url"])
    await api
      .post("/api/admin/" + route)
      .set("Origin", origin)
      .set("Cookie", cookie)
      .set("X-Role", "ADMIN")
      .expect(403);
});
test("writes from a different origin fail", async () => {
  await mock("ADMIN")
    .api.post("/api/admin/folders")
    .set("Origin", "https://other.example")
    .set("Cookie", cookie)
    .expect(403);
});
test("expired sessions fail closed and saves use the session owner", async () => {
  await mock("STUDENT", true)
    .api.get("/api/saved")
    .set("Cookie", cookie)
    .expect(401);
  const { api, saved } = mock();
  await api
    .put("/api/saved/" + id)
    .set("Origin", origin)
    .set("Cookie", cookie)
    .expect(204);
  assert.deepEqual(saved, [id]);
});
test("protected link hidden from public responses", async () => {
  const response = await mock()
    .api.get("/api/items/" + id)
    .expect(200);
  assert.equal(response.body.url, null);
});
test("folder creation validates parent and writes an audit event", async () => {
  const { api, audit } = mock("ADMIN");
  const create = (kind: string) =>
    api
      .post("/api/admin/folders")
      .set("Origin", origin)
      .set("Cookie", cookie)
      .send({ kind, name: "Design", slug: "design", parentId: "campus" });
  await create("SUBJECT").expect(422);
  await create("DEPARTMENT").expect(201);
  assert.deepEqual(audit, ["FOLDER_CREATE"]);
});

test("registration cannot assign privileges and a regular admin cannot change accounts", async () => {
  const { api } = mock("ADMIN");
  await api
    .post("/api/auth/register")
    .set("Origin", origin)
    .send({
      username: "student123",
      name: "Student",
      password: "long example password",
      role: "ADMIN",
    })
    .expect(400);
  await api.get("/api/admin/users").set("Cookie", cookie).expect(403);
  await api
    .patch("/api/admin/users/" + id)
    .set("Cookie", cookie)
    .set("Origin", origin)
    .send({ status: "BLOCKED" })
    .expect(403);
  await api.get("/api/admin/messages").set("Cookie", cookie).expect(403);
});
