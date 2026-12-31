import { z } from "zod";
export const id = z.string().uuid();
export const folderId = z.union([id, z.enum(["campus", "placement"])]);
const page = z
  .object({
    page: z.coerce.number().int().min(1).max(1000000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();
const text = (max: number) => z.string().trim().min(1).max(max);
export const pagination = page;
export const children = page.extend({ q: text(100).optional() });
export const search = children.extend({
  folderId: folderId.optional(),
  category: text(100).optional(),
  language: text(60).optional(),
  kind: z.enum(["FILE", "NOTE", "LINK", "CODE"]).optional(),
});
export const newFolder = z
  .object({
    parentId: folderId,
    kind: z.enum([
      "DEPARTMENT",
      "SEMESTER",
      "SUBJECT",
      "FOLDER",
      "COMPANY",
      "TOPIC",
    ]),
    name: text(90),
    slug: text(120).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    position: z.number().int().min(0).max(1000000).default(0),
  })
  .strict();
export const editFolder = z
  .object({
    name: text(90).optional(),
    position: z.number().int().min(0).max(1000000).optional(),
    tips: z.string().max(30000).optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0);
export type Actor = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "STUDENT";
};
export class Failure extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export function missing(): never {
  throw new Failure(404, "NOT_FOUND", "Resource not found.");
}
export type Page = z.infer<typeof page>;
export type Search = z.infer<typeof search>;
export const windowFor = ({ page, limit }: Page) => ({
  skip: (page - 1) * limit,
  take: limit,
});
export const result = <T>(data: T[], total: number, { page, limit }: Page) => ({
  data,
  page,
  limit,
  total,
});
