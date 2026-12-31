import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { useApp, type Overlay } from "../../lib/context";
import {
  putItem,
  putFolder,
  removeFolder,
  path,
  trail,
  destination,
  campus,
  type Folder,
} from "../../lib/catalog";

function child(f?: Folder): Folder["kind"] {
  if (!f) return "Department";
  if (f.kind === "Department") return "Semester";
  if (f.kind === "Semester") return "Subject";
  if (f.kind === "Track")
    return f.name === "Company Prep" ? "Company" : "Topic";
  return "Folder";
}
export function Controls({ folder: f }: { folder?: Folder }) {
  const navigate = useNavigate();
  const { db, page, open, notify, refresh } = useApp();
  if (!f && page === "placement") return null;
  function add(label: string, format = "File") {
    return (
      <button
        className="primary"
        onClick={() => open({ kind: "item", folder: f, format })}
      >
        <Plus />
        {label}
      </button>
    );
  }
  const name = f?.name;
  const folderAction = !f
    ? "Add folder"
    : f.kind !== "Track"
      ? "Add " +
        child(f).toLowerCase() +
        (child(f) === "Folder" ? "" : " folder")
      : name === "Company Prep"
        ? "Create company"
        : name === "Aptitude"
          ? "Create topic row"
          : "";
  return (
    <div className="row">
      {!f && (
        <button
          className="primary"
          onClick={() => open({ kind: "folder", create: "department" })}
        >
          <Plus />
          New department
        </button>
      )}
      {folderAction && (
        <button
          className="primary"
          onClick={() => open({ kind: "folder", folder: f, create: "child" })}
        >
          <Plus />
          {folderAction}
        </button>
      )}
      {add("Add file")}
      {name === "Coding & DSA" && add("Add code", "Code")}
      {f?.kind === "Topic" && (
        <>
          {add("Add formula", "Formula")}
          {add("Add cheat sheet", "Cheat sheet")}
        </>
      )}
      {f && f.kind !== "Track" && (
        <>
          <button
            className="outline"
            onClick={() => open({ kind: "folder", folder: f })}
          >
            Rename
          </button>
          <button
            className="danger"
            onClick={async () => {
              if (!confirm("Delete " + f.name + "?")) return;
              try {
                await removeFolder(f.id);
                await refresh();
                navigate(f.parent ? destination(db, f.parent) : "/" + page);
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            Delete folder
          </button>
        </>
      )}
    </div>
  );
}
type Model = Exclude<Overlay, { kind: "account" | "detail" }>;
export function Editor({ model: m }: { model: Model }) {
  const navigate = useNavigate();
  const { db, open, page, refresh, notify } = useApp();
  const r = m.kind === "item" ? m.resource : undefined;
  const creating = m.kind === "folder" && m.create;
  const choices = db.folders.filter(
    (x) => r || campus(db, x.id) === (page === "campus"),
  );
  const [parent, setParent] = useState(
    r?.parent || m.folder?.id || choices[0]?.id,
  );
  const [format, setFormat] = useState(
    r?.type || (m.kind === "item" ? m.format : "") || "File",
  );
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const selected = db.folders.find((f) => f.id === parent);
  const department = creating === "department";
  const picker = m.kind === "item" || (creating === "child" && !m.folder);
  const label = department
    ? "Department"
    : creating
      ? child(selected)
      : m.folder?.kind;
  if (picker && !selected) return <p>Create a department first.</p>;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    fail("");
    const data = new FormData(e.currentTarget);
    const value = (key: string) => String(data.get(key) || "");
    try {
      if (m.kind === "tips")
        await putFolder({ ...m.folder, tips: value("tips") });
      else if (m.kind === "folder") {
        const name = value("name");
        const folder = await putFolder(
          creating
            ? {
                id: "",
                name,
                parent: department ? "" : parent,
                kind: department ? "Department" : child(selected),
              }
            : { ...m.folder!, name },
        );

        if (creating)
          navigate(
            destination({ ...db, folders: [...db.folders, folder] }, folder.id),
          );
      } else {
        const input = data.get("file") as File | null;
        const file = input?.name ? input : undefined;
        const ext =
          format === "File"
            ? file?.name.split(".").pop()?.toLowerCase() || r?.ext
            : undefined;
        const cat = campus(db, parent)
          ? value("cat")
          : trail(db, parent)[0].name;
        await putItem(
          {
            id: r?.id || "",
            title: value("title"),
            type: format,
            cat,
            parent,
            ext,
            topic: value("topic"),
            source: value("source"),
            desc: value("desc"),
            lang: value("lang"),
            url: value("url"),
            body: value("body"),
            sample: format === "PDF",
            downloads: 0,
          },
          file,
        );
        if (!r || r.parent !== parent)
          navigate(
            destination(db, parent) + (format === "Link" ? "?links=1" : ""),
          );
      }
      await refresh();
      open(null);
      notify("Changes saved");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h2>
        {m.kind === "folder"
          ? (creating ? "Create " : "Rename ") + label
          : m.kind === "tips"
            ? "Resources & tips"
            : r
              ? "Edit material"
              : "Add material"}
      </h2>
      <form className="stack" onSubmit={submit}>
        {picker && (
          <label>
            Location
            <select value={parent} onChange={(e) => setParent(e.target.value)}>
              {choices.map((f) => (
                <option key={f.id} value={f.id}>
                  {path(db, f.id)}
                </option>
              ))}
            </select>
          </label>
        )}
        {m.kind === "folder" ? (
          <label>
            {label} name
            <input
              required
              name="name"
              maxLength={90}
              defaultValue={creating ? "" : m.folder?.name}
            />
          </label>
        ) : m.kind === "tips" ? (
          <label>
            Text and links
            <textarea name="tips" rows={8} defaultValue={m.folder.tips} />
          </label>
        ) : (
          <>
            <label>
              Format
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
              >
                {[
                  "File",
                  "Link",
                  "Code",
                  "Note",
                  "Formula",
                  "Cheat sheet",
                  ...(r?.type === "PDF" ? ["PDF"] : []),
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {campus(db, parent) && (
              <label>
                Category
                <select name="cat" defaultValue={r?.cat}>
                  {db.academic.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Title or file name
              <input
                name="title"
                required
                defaultValue={r?.title}
                maxLength={160}
              />
            </label>
            <label>
              Topic
              <input name="topic" defaultValue={r?.topic} />
            </label>
            <label>
              Description
              <input name="desc" defaultValue={r?.desc} />
            </label>
            <label>
              Source or author
              <input
                name="source"
                required
                defaultValue={r?.source || db.user?.name}
              />
            </label>
            {format === "File" ? (
              <label>
                {r?.ext ? "Replace file (optional)" : "Choose file"} · 25 MB
                maximum
                <input
                  type="file"
                  required={!r?.ext}
                  name="file"
                  accept={db.formats.map((x) => "." + x).join(",")}
                />
                <small>
                  PDF, Word, PowerPoint or plain text. Sign-in required for
                  downloads.
                </small>
              </label>
            ) : format === "Link" ? (
              <label>
                Resource URL
                <input required type="url" name="url" defaultValue={r?.url} />
              </label>
            ) : (
              <>
                {format === "Code" && (
                  <label>
                    Programming language
                    <input name="lang" defaultValue={r?.lang} />
                  </label>
                )}
                <label>
                  Content
                  <textarea
                    required
                    name="body"
                    rows={8}
                    defaultValue={r?.body}
                    spellCheck={format !== "Code"}
                  />
                </label>
              </>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="danger">
            {error}
          </p>
        )}
        <button disabled={busy} className="primary">
          {busy ? "Saving…" : "Save changes"}
        </button>
      </form>
    </>
  );
}

import { useNavigate } from "react-router-dom";
