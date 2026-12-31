import type { Prisma, PrismaClient, Folder } from "@prisma/client";
import type { z } from "zod";
import {
  Failure,
  missing,
  result,
  windowFor,
  type Search,
  type Page,
  type newFolder,
  type editFolder,
} from "./validation.js";

type Reader = Prisma.TransactionClient;
export async function folder(db: Reader, key: string) {
  const f = await db.folder.findFirst({
    where: ["campus", "placement"].includes(key)
      ? { kind: "ROOT", slug: key }
      : { id: key },
  });
  return f ?? missing();
}
export async function breadcrumb(db: Reader, key: string) {
  const current = await folder(db, key);
  const parents = [];
  let parent = current.parentId;
  while (parent) {
    const f = await folder(db, parent);
    parents.unshift({ id: f.id, name: f.name, slug: f.slug });
    parent = f.parentId;
  }
  return { ...current, breadcrumb: parents };
}
const contains = (q: string) => ({
  contains: q.replace(/[\\%_]/g, "\\$&"),
  mode: "insensitive" as const,
});
export async function listChildren(
  db: PrismaClient,
  key: string,
  input: Search,
) {
  const parent = await folder(db, key);
  const where = {
    parentId: parent.id,
    name: input.q ? contains(input.q) : undefined,
  };
  const [data, total] = await db.$transaction(
    [
      db.folder.findMany({
        where,
        orderBy: [{ position: "asc" }, { id: "asc" }],
        ...windowFor(input),
      }),
      db.folder.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return result(data, total, input);
}
// Restrict public and saved responses to display fields. Private object keys
// and protected destinations never enter list results.
const summary = {
  id: true,
  folderId: true,
  title: true,
  kind: true,
  source: true,
  description: true,
  category: true,
  topic: true,
  language: true,
  noteType: true,
  requiresLogin: true,
  downloads: true,
  createdAt: true,
} as const;
export async function listItems(db: PrismaClient, input: Search) {
  const { kind, language, category, folderId, q } = input;
  const where: Prisma.ItemWhereInput = { kind, language, category };
  if (folderId) {
    const root = await folder(db, folderId);
    const ids = [root.id];
    // Expand descendants for scoped searches, keep normal folder views direct.
    if (q || kind || language || category || root.kind === "ROOT") {
      let level = [root.id];
      while (level.length) {
        const rows = await db.folder.findMany({
          where: { parentId: { in: level } },
          select: { id: true },
        });
        level = rows.map((r) => r.id);
        ids.push(...level);
      }
    }
    where.folderId = { in: ids };
  }
  if (q) {
    const match = contains(q);
    where.OR = [
      { title: match },
      { description: match },
      { topic: match },
      { folder: { name: match } },
    ];
  }
  const [data, total] = await db.$transaction(
    [
      db.item.findMany({
        where,
        select: summary,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        ...windowFor(input),
      }),
      db.item.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return result(data, total, input);
}
export async function detail(db: Reader, id: string) {
  const row = await db.item.findUnique({
    where: { id },
    select: { ...summary, body: true, url: true },
  });
  if (!row) return missing();
  return { ...row, url: row.requiresLogin ? null : row.url };
}
export async function saved(db: PrismaClient, userId: string, input: Page) {
  const where = { userId };
  const [rows, total] = await db.$transaction(
    [
      db.savedItem.findMany({
        where,
        select: { item: { select: summary } },
        orderBy: [{ createdAt: "desc" }, { itemId: "asc" }],
        ...windowFor(input),
      }),
      db.savedItem.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return result(
    rows.map((r) => r.item),
    total,
    input,
  );
}
export async function bookmark(
  db: Reader,
  userId: string,
  itemId: string,
  save: boolean,
) {
  const key = { userId, itemId };
  if (save)
    await db.savedItem.upsert({
      where: { userId_itemId: key },
      create: key,
      update: {},
    });
  else await db.savedItem.deleteMany({ where: key });
}
function allowed(parent: Folder) {
  switch (parent.kind) {
    case "ROOT":
      return parent.slug === "campus" ? "DEPARTMENT" : null;
    case "DEPARTMENT":
      return "SEMESTER";
    case "SEMESTER":
      return "SUBJECT";
    case "SUBJECT":
    case "FOLDER":
      return "FOLDER";
    case "TRACK":
      return parent.slug === "companies"
        ? "COMPANY"
        : parent.slug === "aptitude"
          ? "TOPIC"
          : null;
    default:
      return null;
  }
}
type Mutation =
  | { action: "CREATE"; data: z.infer<typeof newFolder> }
  | { action: "UPDATE"; id: string; data: z.infer<typeof editFolder> }
  | { action: "DELETE"; id: string };
export async function changeFolder(
  db: PrismaClient,
  userId: string,
  op: Mutation,
) {
  return db.$transaction(async (tx) => {
    let row: Folder;
    if (op.action === "CREATE") {
      const parent = await folder(tx, op.data.parentId);
      if (allowed(parent) !== op.data.kind)
        throw new Failure(
          422,
          "BAD_PARENT",
          "Choose an appropriate parent folder.",
        );
      row = await tx.folder.create({
        data: { ...op.data, parentId: parent.id },
      });
    } else {
      const old = await folder(tx, op.id);
      if (old.kind === "ROOT" || old.kind === "TRACK")
        throw new Failure(409, "CORE_FOLDER", "Core navigation is fixed.");
      const where = { id: op.id };
      if (op.action === "UPDATE") {
        if (op.data.tips !== undefined && old.kind !== "COMPANY")
          throw new Failure(422, "COMPANY_ONLY", "Tips belong to companies.");
        row = await tx.folder.update({ where, data: op.data });
      } else {
        // Database RESTRICT also prevents a concurrent insert from being orphaned.
        if (
          (await tx.folder.count({ where: { parentId: op.id } })) ||
          (await tx.item.count({ where: { folderId: op.id } }))
        )
          throw new Failure(409, "NOT_EMPTY", "Empty the folder first.");
        row = await tx.folder.delete({ where });
      }
    }
    await tx.auditLog.create({
      data: { userId, targetId: row.id, action: "FOLDER_" + op.action },
    });
    return row;
  });
}
