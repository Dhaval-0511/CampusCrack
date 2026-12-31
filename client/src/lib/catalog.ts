export type Folder = {
  id: string;
  parent: string;
  name: string;
  kind:
    | "Track"
    | "Department"
    | "Semester"
    | "Subject"
    | "Folder"
    | "Topic"
    | "Company";
  slug?: string;
  tips?: string;
};
export type Resource = {
  id: string;
  parent: string;
  title: string;
  type: string;
  source?: string;
  desc?: string;
  body?: string;
  ext?: string;
  url?: string;
  topic?: string;
  cat: string;
  lang?: string;
  sample?: boolean;
  downloads: number;
};
export type Catalog = {
  folders: Folder[];
  resources: Resource[];
  user: User | null;
  admin: boolean;

  contact: string;
  saved: string[];
  academic: string[];
  formats: string[];
};
export function trail(db: Catalog, id: string): Folder[] {
  const f = db.folders.find((v) => v.id === id);
  return f ? [...trail(db, f.parent), f] : [];
}
export const path = (db: Catalog, id: string) =>
  trail(db, id)
    .map((f) => f.name)
    .join(" / ");
export const campus = (db: Catalog, id: string) =>
  trail(db, id)[0]?.kind === "Department";
export function destination(db: Catalog, id: string) {
  const segments = trail(db, id).map((f) => {
    return f.slug || f.id;
  });
  return (
    "/" + (campus(db, id) ? "campus" : "placement") + "/" + segments.join("/")
  );
}

export type User = {
  id: string;
  name: string;
  username: string;
  status: "ACTIVE" | "INACTIVE" | "BLOCKED";
  isOwner: boolean;
  role: "STUDENT" | "ADMIN";
};
export async function request(url: string, method = "GET", body?: unknown) {
  const form = body instanceof FormData;
  const response = await fetch("/api/" + url, {
    method,
    credentials: "same-origin",
    headers: body && !form ? { "Content-Type": "application/json" } : {},
    body: form ? body : body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    if (response.status === 401 && !url.startsWith("auth/"))
      window.dispatchEvent(new Event("expired"));
    throw Error(
      data?.error?.message || "Could not complete the request. Try again.",
    );
  }
  return response;
}
export async function api<T = void>(
  url: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await request(url, method, body);
  return response.status === 204 ? (undefined as T) : response.json();
}
type RawFolder = {
  id: string;
  parentId: string | null;
  slug: string;
  name: string;
  tips?: string;
  kind: string;
};
type RawItem = Resource & {
  kind: string;
  folderId: string;
  language?: string;
  description?: string;
  category?: string;
  noteType?: string;
};
function mapFolder(f: RawFolder, roots: string[]): Folder {
  return {
    id: f.id,
    name: f.name,
    tips: f.tips,
    slug: f.slug,
    parent: !f.parentId || roots.includes(f.parentId) ? "" : f.parentId,
    kind: (f.kind.charAt(0) + f.kind.slice(1).toLowerCase()) as Folder["kind"],
  };
}
async function loadSaved() {
  const saved: string[] = [];
  for (let n = 1; ; n++) {
    const { data, total } = await api<{
      data: { id: string }[];
      total: number;
    }>("saved?limit=50&page=" + n);
    saved.push(...data.map((r) => r.id));
    if (saved.length >= total || !data.length) return saved;
  }
}
export async function state(): Promise<Catalog> {
  const folders: RawFolder[] = [],
    items: RawItem[] = [];
  const [me, first] = await Promise.all([
    api<{ user: User | null }>("auth/me"),
    page(1),
  ]);
  function page(n: number) {
    return api<{ folders: RawFolder[]; items: RawItem[]; more: boolean }>(
      "catalog?limit=50&page=" + n,
    );
  }
  let batch = first,
    n = 1;
  while (true) {
    folders.push(...batch.folders);
    items.push(...batch.items);
    if (!batch.more) break;
    batch = await page(++n);
  }
  const roots = folders.filter((f) => f.kind === "ROOT").map((f) => f.id);
  const resources = items.map((r) => ({
    id: r.id,
    parent: r.folderId,
    title: r.title,
    source: r.source,
    body: r.body || "",
    url: r.url || "",
    type:
      r.noteType === "FORMULA"
        ? "Formula"
        : r.noteType === "CHEATSHEET"
          ? "Cheat sheet"
          : r.kind.charAt(0) + r.kind.slice(1).toLowerCase(),
    ext: r.ext,
    cat: r.category || "",
    topic: r.topic || "",
    lang: r.language || "",
    desc: r.description || "",
    downloads: r.downloads,
  }));
  return {
    folders: folders
      .filter((f) => f.kind !== "ROOT")
      .map((f) => mapFolder(f, roots)),
    resources,
    user: me.user,
    admin: me.user?.role === "ADMIN",
    saved: me.user ? await loadSaved() : [],
    academic: [
      "Semester Notes",
      "Question Papers",
      "Practicals",
      "Viva",
      "Reference",
    ],
    formats: ["pdf", "doc", "docx", "txt", "ppt", "pptx"],
    contact: import.meta.env.VITE_CONTACT_EMAIL || "",
  };
}
export const bookmark = (id: string, saved: boolean) =>
  api("saved/" + id, saved ? "DELETE" : "PUT");
export async function putFolder(f: Folder) {
  const slug =
    f.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || crypto.randomUUID();
  const row = await api<RawFolder>(
    "admin/folders" + (f.id ? "/" + f.id : ""),
    f.id ? "PATCH" : "POST",
    f.id
      ? {
          name: f.name,
          ...(f.kind === "Company" ? { tips: f.tips || "" } : {}),
        }
      : {
          kind: f.kind.toUpperCase(),
          parentId: f.parent || "campus",
          name: f.name,
          slug,
        },
  );
  return { ...mapFolder(row, []), parent: f.parent };
}
export const removeFolder = (id: string) =>
  api("admin/folders/" + id, "DELETE");
export const removeItem = (id: string) => api("admin/items/" + id, "DELETE");
export async function putItem(r: Resource, file?: File) {
  const form = new FormData();
  for (const key of [
    "title",
    "parent",
    "source",
    "type",
    "topic",
    "desc",
    "cat",
    "url",
    "lang",
    "body",
  ] as const)
    form.set(key, r[key] || "");
  if (file) form.set("file", file);
  await api(
    "admin/items" + (r.id ? "/" + r.id : ""),
    r.id ? "PATCH" : "POST",
    form,
  );
}
export async function download(r: Resource) {
  const response = await request("items/" + r.id + "/download", "POST");
  if (r.type === "Link") {
    const data = await response.json();
    if (/^https?:\/\//i.test(data.url)) location.assign(data.url);
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await response.blob());
  a.download = r.title + (/\.\w+$/.test(r.title) ? "" : "." + (r.ext || "txt"));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
