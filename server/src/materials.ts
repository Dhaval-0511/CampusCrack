import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import type { Express, RequestHandler } from "express";
import { fileTypeFromBuffer } from "file-type";
import { z } from "zod";
import type { PrismaClient, Prisma } from "@prisma/client";
import { Failure, id, pagination, windowFor, missing } from "./validation.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fields: 12,
    fieldSize: 200000,
    fileSize: 25 * 1024 * 1024,
  },
});
const material = z
  .object({
    parent: id,
    title: z.string().trim().min(1).max(160),
    source: z.string().trim().min(1).max(200),
    type: z.enum(["File", "Link", "Note", "Code", "Cheat sheet", "Formula"]),
    desc: z.string().max(2000).default(""),
    cat: z.string().max(120).optional(),
    topic: z.string().max(120).optional(),
    lang: z.string().trim().max(60).optional(),
    body: z.string().max(150000).optional(),
    url: z.string().trim().max(2048).optional(),
  })
  .strict();
const invalid = (s: string) => new Failure(422, "INVALID_MATERIAL", s);
async function checkFile(file: Express.Multer.File) {
  const extension = file.originalname.split(".").pop()?.toLowerCase() || "";
  const bytes = file.buffer;
  let ok = false;
  try {
    if (extension === "txt")
      ok = !new TextDecoder("utf8", { fatal: true })
        .decode(bytes)
        .includes("\0");
    else if (extension === "pdf")
      ok = bytes.subarray(0, 5).toString() === "%PDF-";
    else if (["doc", "ppt"].includes(extension))
      ok = bytes.subarray(0, 8).toString("hex") === "d0cf11e0a1b11ae1";
    else if (["docx", "pptx"].includes(extension))
      ok = (await fileTypeFromBuffer(bytes))?.ext === extension;
  } catch {
    ok = false;
  }
  if (!ok || !file.size)
    throw invalid(
      "Choose a valid PDF, Word, PowerPoint or UTF-8 text file up to 25 MB.",
    );
  return extension;
}
export function materials(
  app: Express,
  store: () => PrismaClient,
  requireUser: RequestHandler,
) {
  app.get("/api/catalog", async (req, res) => {
    const input = pagination.parse(req.query);
    const db = store();
    const page = windowFor(input);
    const [folders, items] = await db.$transaction(
      [
        db.folder.findMany({
          ...page,
          orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        }),
        db.item.findMany({
          ...page,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          include: { file: { select: { extension: true } } },
        }),
      ],
      { isolationLevel: "RepeatableRead" },
    );
    res.json({
      folders,
      items: items.map(({ fileId, file, url, ...r }) => ({
        ...r,
        ext: file?.extension,
        url: res.locals.actor?.role === "ADMIN" ? url : null,
      })),
      more: Math.max(folders.length, items.length) === input.limit,
    });
  });
  const write: RequestHandler = async (req, res) => {
    const input = material.parse(req.body);
    const itemId = req.method === "PATCH" ? id.parse(req.params.id) : undefined;
    const kind =
      input.type === "File"
        ? "FILE"
        : input.type === "Link"
          ? "LINK"
          : input.type === "Code"
            ? "CODE"
            : "NOTE";
    if (
      kind === "LINK" &&
      (!input.url ||
        !/^https?:\/\//i.test(input.url) ||
        !URL.canParse(input.url))
    )
      throw invalid("Enter an HTTP or HTTPS link.");
    if ((kind === "CODE" || kind === "NOTE") && !input.body?.trim())
      throw invalid("Enter the content.");
    if (req.file && kind !== "FILE") throw invalid("Unexpected upload.");
    const file = req.file,
      extension = file ? await checkFile(file) : "";
    const saved = await store().$transaction(
      async (tx) => {
        const old = itemId
          ? await tx.item.findUniqueOrThrow({
              where: { id: itemId },
              select: { fileId: true },
            })
          : null;
        let fileId = kind === "FILE" ? old?.fileId : null;
        if (file) {
          const stored = await tx.storedFile.create({
            data: {
              key: randomUUID(),
              extension,
              originalName: file.originalname,
              sizeBytes: file.size,
              status: "READY",
              content: { create: { bytes: new Uint8Array(file.buffer) } },
            },
            select: { id: true },
          });
          fileId = stored.id;
        }
        if (kind === "FILE" && !fileId) throw invalid("Choose a file.");
        const data: Prisma.ItemUncheckedCreateInput = {
          folderId: input.parent,
          title: input.title,
          source: input.source,
          category: input.cat || null,
          topic: input.topic || null,
          description: input.desc,
          kind,
          fileId: fileId || null,
          requiresLogin: kind === "FILE" || kind === "LINK",
          url: kind === "LINK" ? input.url : null,
          body: kind === "CODE" || kind === "NOTE" ? input.body : null,
          language: kind === "CODE" ? input.lang || "Text" : null,
          noteType:
            kind === "NOTE"
              ? input.type === "Formula"
                ? "FORMULA"
                : input.type === "Cheat sheet"
                  ? "CHEATSHEET"
                  : "GENERAL"
              : null,
        };
        const row = itemId
          ? await tx.item.update({ where: { id: itemId }, data })
          : await tx.item.create({ data });
        if (old?.fileId && old.fileId !== fileId)
          await tx.storedFile.delete({ where: { id: old.fileId } });
        await tx.auditLog.create({
          data: {
            action: itemId ? "ITEM_UPDATE" : "ITEM_CREATE",
            targetId: row.id,
            userId: res.locals.actor.id,
          },
        });
        return { id: row.id };
      },
      { timeout: 60000 },
    );
    res.status(itemId ? 200 : 201).json(saved);
  };
  app.post("/api/admin/items", upload.single("file"), write);
  app.patch("/api/admin/items/:id", upload.single("file"), write);
  app.delete("/api/admin/items/:id", async (req, res) => {
    const itemId = id.parse(req.params.id);
    await store().$transaction(async (tx) => {
      const row = await tx.item.delete({ where: { id: itemId } });
      if (row.fileId) await tx.storedFile.delete({ where: { id: row.fileId } });
      await tx.auditLog.create({
        data: {
          action: "ITEM_DELETE",
          targetId: itemId,
          userId: res.locals.actor.id,
        },
      });
    });
    res.sendStatus(204);
  });
  app.post(
    "/api/items/:id/download",
    requireUser,
    rateLimit({
      windowMs: 60000,
      limit: 30,
      keyGenerator: (_req, res) => res.locals.actor.id,
    }),
    async (req, res) => {
      const db = store();
      const itemId = id.parse(req.params.id);
      const item = await db.item.findUnique({
        where: { id: itemId },
        include: { file: { include: { content: true } } },
      });
      if (!item) return missing();
      if (
        item.kind === "FILE" &&
        (!item.file?.content || item.file.status !== "READY")
      )
        return missing();
      await db.item.update({
        where: { id: itemId },
        data: { downloads: { increment: 1 } },
        select: { id: true },
      });
      if (item.kind === "LINK") return void res.json({ url: item.url });
      const name =
        item.file?.originalName ||
        (item.kind === "CODE" && /\.\w+$/.test(item.title)
          ? item.title
          : item.title + ".txt");
      const bytes = item.file?.content?.bytes || Buffer.from(item.body || "");
      res
        .attachment(name)
        .type("application/octet-stream")
        .send(Buffer.from(bytes));
    },
  );
}
