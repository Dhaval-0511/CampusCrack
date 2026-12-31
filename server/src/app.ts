import express, {
  type RequestHandler,
  type ErrorRequestHandler,
} from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { ZodError } from "zod";
import * as check from "./validation.js";
import * as catalog from "./catalog.js";

import { accounts, identity, cookie } from "./accounts.js";
import { materials } from "./materials.js";
import { MulterError } from "multer";
const requireUser: RequestHandler = (_req, res, next) => {
  if (!res.locals.actor)
    throw new check.Failure(401, "SIGN_IN", "Sign in first.");
  next();
};
const requireAdmin: RequestHandler = (_req, res, next) => {
  if (res.locals.actor.role !== "ADMIN")
    throw new check.Failure(403, "FORBIDDEN", "Administrator access required.");
  next();
};
const errors: ErrorRequestHandler = (error, _req, res, _next) => {
  const fail = (status: number, code: string, message: string) =>
    res.status(status).json({ error: { code, message } });
  if (error instanceof MulterError)
    return fail(400, "UPLOAD", "Check file type and size (25 MB maximum).");
  if (error instanceof check.Failure)
    return fail(error.status, error.code, error.message);
  if (error instanceof ZodError || error?.type === "entity.parse.failed")
    return fail(400, "INVALID_INPUT", "Check your request fields.");
  if (error?.status === 413)
    return fail(413, "TOO_LARGE", "Request too large.");
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025")
      return fail(404, "NOT_FOUND", "Resource not found.");
    if (["P2002", "P2003", "P2004"].includes(error.code))
      return fail(409, "CONFLICT", "A related record prevents this change.");
  }
  if (error instanceof Prisma.PrismaClientInitializationError)
    return fail(503, "UNAVAILABLE", "Catalog unavailable.");
  return fail(500, "INTERNAL", "Request could not be completed.");
};
export function createApp(db: PrismaClient | null, origin: string) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    "/api",
    rateLimit({
      windowMs: 60000,
      limit: 180,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: {
        error: { code: "RATE_LIMIT", message: "Please try again later." },
      },
    }),
  );
  app.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.get("/api/ready", async (_req, res) => {
    try {
      if (db && (await db.folder.count({ where: { kind: "ROOT" } })) === 2) {
        res.json({ status: "ready" });
        return;
      }
    } catch {
      /* Never expose connection details on a public endpoint. */
    }
    res.status(503).json({ status: "unavailable" });
  });
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", databaseConfigured: Boolean(db) });
  });
  app.use((req, _res, next) => {
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.get("origin") !== origin
    )
      throw new check.Failure(403, "ORIGIN", "Invalid request origin.");
    next();
  });
  app.use(express.json({ limit: "64kb", strict: true }));
  app.use(async (req, res, next) => {
    const token = req.headers.cookie
      ?.split(/;\s*/)
      .find((v) => v.startsWith(cookie + "="))
      ?.slice(cookie.length + 1);
    if (db && token && /^[0-9a-f]{64}$/.test(token)) {
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const session = await db.session.findUnique({
        where: { tokenHash },
        select: {
          expiresAt: true,
          user: { select: identity },
        },
      });
      if (
        session &&
        session.user.status === "ACTIVE" &&
        session.expiresAt > new Date()
      ) {
        res.locals.actor = session.user;
        res.locals.tokenHash = tokenHash;
      }
    }
    next();
  });
  app.get("/api/auth/me", (_req, res) => {
    res.json({ user: res.locals.actor ?? null });
  });
  app.use("/api/admin", requireUser, requireAdmin);
  app.use("/api/saved", requireUser);
  accounts(app, store, requireUser);
  materials(app, store, requireUser);
  app.post("/api/auth/logout", requireUser, async (_req, res) => {
    await db!.session.deleteMany({
      where: { tokenHash: res.locals.tokenHash },
    });
    res
      .clearCookie(cookie, {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
      })
      .sendStatus(204);
  });
  function store() {
    if (!db)
      throw new check.Failure(
        503,
        "DATABASE_OFFLINE",
        "Database not configured.",
      );
    return db;
  }
  app.get("/api/folders/:id/children", async (req, res) => {
    const key = check.folderId.parse(req.params.id),
      input = check.children.parse(req.query);
    res.json(await catalog.listChildren(store(), key, input));
  });
  app.get("/api/folders/:id", async (req, res) => {
    const key = check.folderId.parse(req.params.id);
    res.json(await catalog.breadcrumb(store(), key));
  });
  app.get("/api/items", async (req, res) => {
    const input = check.search.parse(req.query);
    res.json(await catalog.listItems(store(), input));
  });
  app.get("/api/items/:id", async (req, res) => {
    const id = check.id.parse(req.params.id);
    res.json(await catalog.detail(store(), id));
  });
  app.get("/api/saved", async (req, res) => {
    res.json(
      await catalog.saved(
        store(),
        res.locals.actor.id,
        check.pagination.parse(req.query),
      ),
    );
  });
  for (const method of ["put", "delete"] as const) {
    app[method]("/api/saved/:id", async (req, res) => {
      await catalog.bookmark(
        store(),
        res.locals.actor.id,
        check.id.parse(req.params.id),
        method === "put",
      );
      res.sendStatus(204);
    });
  }
  app.post("/api/admin/folders", async (req, res) => {
    const data = check.newFolder.parse(req.body);
    res.status(201).json(
      await catalog.changeFolder(store(), res.locals.actor.id, {
        action: "CREATE",
        data,
      }),
    );
  });
  app.patch("/api/admin/folders/:id", async (req, res) => {
    res.json(
      await catalog.changeFolder(store(), res.locals.actor.id, {
        action: "UPDATE",
        id: check.id.parse(req.params.id),
        data: check.editFolder.parse(req.body),
      }),
    );
  });
  app.delete("/api/admin/folders/:id", async (req, res) => {
    await catalog.changeFolder(store(), res.locals.actor.id, {
      action: "DELETE",
      id: check.id.parse(req.params.id),
    });
    res.sendStatus(204);
  });
  app.use(() => check.missing());
  app.use(errors);
  return app;
}
