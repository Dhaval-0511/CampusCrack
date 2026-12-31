import type { Express, RequestHandler, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { randomBytes, createHash } from "node:crypto";
import argon2 from "argon2";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import {
  Failure,
  id,
  pagination,
  windowFor,
  result,
  missing,
} from "./validation.js";

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/);
const password = z.string().min(1).max(128);
const newPassword = password.min(12).refine((s) => !!s.trim());
const credentials = z.object({ username, password }).strict();
const signup = credentials.extend({
  name: z.string().trim().min(1).max(90),
  password: newPassword,
});
export const identity = {
  id: true,
  name: true,
  username: true,
  role: true,
  status: true,
  isOwner: true,
} as const;
export const cookie = "__Host-campus";
const options = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
};
const dummy = argon2.hash(randomBytes(32));
const deny = () =>
  new Failure(
    401,
    "LOGIN_FAILED",
    "Unable to sign in. Check your details or create an account.",
  );
const limit = (count: number, minutes: number) =>
  rateLimit({
    windowMs: minutes * 60000,
    limit: count,
    legacyHeaders: false,
    standardHeaders: "draft-7",
    message: {
      error: {
        code: "RATE_LIMIT",
        message: "Too many attempts. Please try again later.",
      },
    },
  });
export function accounts(
  app: Express,
  store: () => PrismaClient,
  requireUser: RequestHandler,
) {
  const authLimit = limit(10, 1);
  async function issue(
    db: PrismaClient,
    id: string,
    expected: string,
    res: Response,
  ) {
    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const user = await db.user.findFirst({
      where: { id, passwordHash: expected, status: "ACTIVE" },
      select: identity,
    });
    if (!user) throw deny();
    const maxAge = (user.role === "ADMIN" ? 8 : 168) * 3600000;
    await db.session.create({
      data: { tokenHash, userId: id, expiresAt: new Date(Date.now() + maxAge) },
      select: { expiresAt: true },
    });
    res.cookie(cookie, token, { ...options, maxAge }).json({ user });
  }
  app.post("/api/auth/register", authLimit, limit(5, 60), async (req, res) => {
    const input = signup.parse(req.body);
    if (input.username === "dhaval")
      throw new Failure(409, "TAKEN", "Choose another username.");
    const passwordHash = await argon2.hash(input.password);
    const db = store();
    const user = await db.user.create({
      data: { name: input.name, username: input.username, passwordHash },
      select: { id: true },
    });
    await issue(db, user.id, passwordHash, res);
  });
  app.post("/api/auth/login", authLimit, async (req, res) => {
    const input = credentials.parse(req.body);
    const db = store(),
      user = await db.user.findUnique({
        where: { username: input.username },
        select: { id: true, passwordHash: true, status: true },
      });
    const ok = await argon2.verify(
      user?.passwordHash || (await dummy),
      input.password,
    );
    if (!ok || !user?.passwordHash) throw deny();
    if (user.status !== "ACTIVE")
      throw new Failure(
        403,
        "DISABLED",
        "This account is blocked or inactive. Contact Dhaval.",
      );
    await issue(db, user.id, user.passwordHash, res);
  });
  app.post("/api/auth/password", requireUser, authLimit, async (req, res) => {
    const input = z
      .object({ current: password, password: newPassword })
      .strict()
      .parse(req.body);
    const db = store(),
      uid = res.locals.actor.id;
    const user = await db.user.findUnique({
      where: { id: uid },
      select: { passwordHash: true },
    });
    if (
      !user?.passwordHash ||
      !(await argon2.verify(user.passwordHash, input.current))
    )
      throw deny();
    if (input.current === input.password)
      throw new Failure(400, "SAME", "Choose a different password.");
    const passwordHash = await argon2.hash(input.password);
    await db.user.update({
      where: { id: uid, passwordHash: user.passwordHash, status: "ACTIVE" },
      data: { passwordHash },
      select: { id: true },
    });
    await issue(db, uid, passwordHash, res);
  });
  const owner: RequestHandler = (_req, res, next) => {
    if (!res.locals.actor?.isOwner)
      throw new Failure(
        403,
        "OWNER_ONLY",
        "Only the owner can manage accounts.",
      );
    next();
  };
  app.use("/api/admin/users", owner);
  app.get("/api/admin/users", async (req, res) => {
    const input = pagination
      .extend({ q: z.string().trim().max(90).optional() })
      .parse(req.query);
    const match = {
      contains: input.q?.replace(/[\\%_]/g, "\\$&"),
      mode: "insensitive" as const,
    };
    const where = input.q ? { OR: [{ name: match }, { username: match }] } : {};
    const db = store();
    const [rows, total] = await db.$transaction([
      db.user.findMany({
        where,
        select: { ...identity, createdAt: true },
        orderBy: [{ isOwner: "desc" }, { createdAt: "desc" }, { id: "asc" }],
        ...windowFor(input),
      }),
      db.user.count({ where }),
    ]);
    res.json(result(rows, total, input));
  });
  app.patch("/api/admin/users/:id", async (req, res) => {
    const targetId = id.parse(req.params.id);
    const data = z
      .object({
        role: z.enum(["STUDENT", "ADMIN"]).optional(),
        status: z.enum(["ACTIVE", "INACTIVE", "BLOCKED"]).optional(),
      })
      .strict()
      .refine((v) => !!(v.role || v.status))
      .parse(req.body);
    if (targetId === res.locals.actor.id)
      throw new Failure(403, "PROTECTED", "Owner access cannot be changed.");
    const user = await store().$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetId, isOwner: false },
        data,
        select: identity,
      });
      await tx.auditLog.create({
        data: {
          userId: res.locals.actor.id,
          targetId,
          action: "USER_" + [data.role, data.status].filter(Boolean).join("_"),
        },
      });
      return user;
    });
    res.json(user);
  });
  app.post("/api/contact", limit(3, 60), async (req, res) => {
    const data = z
      .object({
        name: z.string().trim().min(1).max(100),
        email: z.string().trim().email().max(254),
        message: z.string().trim().min(1).max(5000),
        website: z.literal("").optional(),
      })
      .strict()
      .parse(req.body);
    await store().contactMessage.create({
      data: { name: data.name, email: data.email, message: data.message },
      select: { id: true },
    });
    res.sendStatus(201);
  });
  app.get("/api/admin/messages", owner, async (req, res) => {
    const input = pagination.parse(req.query),
      db = store();
    const [rows, total] = await db.$transaction([
      db.contactMessage.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        ...windowFor(input),
      }),
      db.contactMessage.count(),
    ]);
    res.json(result(rows, total, input));
  });
}
