import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Bookmark,
  Download,
  ExternalLink,
  FileText,
  CodeXml,
  Link2,
  Copy,
  GraduationCap,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "../lib/context";
import {
  bookmark,
  download,
  path,
  destination,
  removeItem,
  type Resource,
} from "../lib/catalog";
import { Paged, RichText } from "../components/Common";
function Actions({ r, full = false }: { r: Resource; full?: boolean }) {
  const { db, open, refresh, notify } = useApp();
  const saved = db.saved.includes(r.id);
  async function run(action: () => Promise<void>) {
    if (!db.user) return open({ kind: "account" });
    try {
      await action();
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return (
    <>
      <button
        aria-label={saved ? "Unsave resource" : "Save resource"}
        aria-pressed={saved}
        className={saved ? "active" : ""}
        onClick={() =>
          run(async () => {
            await bookmark(r.id, saved);
            await refresh();
            notify(saved ? "Removed from saved" : "Saved to your library");
          })
        }
      >
        <Bookmark fill={saved ? "currentColor" : "none"} />
        {full && (saved ? "Saved" : "Save")}
      </button>
      {r.type === "Link" ? (
        <button
          className={full ? "primary" : ""}
          onClick={() => run(() => download(r))}
          aria-label={"Open " + r.title}
        >
          <ExternalLink />
          {full && "Open link"}
        </button>
      ) : (
        <button
          className={full ? "primary" : ""}
          aria-label={"Download " + r.title}
          onClick={() => run(() => download(r))}
        >
          <Download />
          {full && "Download"}
        </button>
      )}
    </>
  );
}
export function Resources({
  items,
  size,
}: {
  items: Resource[];
  size?: number;
}) {
  const { db, view } = useApp();
  if (!items.length)
    return (
      <div className="panel empty">
        <FileText />
        <p>No resources here yet.</p>
      </div>
    );
  return (
    <Paged items={items} size={size}>
      {(slice) => (
        <div className="list">
          {slice.map((r) => {
            const Icon =
              r.type === "Code"
                ? CodeXml
                : r.type === "Link"
                  ? Link2
                  : FileText;
            return (
              <div key={r.id}>
                <span className={"square " + r.type}>
                  <Icon />
                </span>
                <button className="grow" onClick={() => view(r.id)}>
                  <strong>{r.title}</strong>
                  <small>
                    {[
                      r.ext?.toUpperCase() || r.type,
                      r.lang,
                      path(db, r.parent),
                      r.sample ? "Sample" : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </button>
                <Actions r={r} />
                <DeleteMaterial resource={r} />
              </div>
            );
          })}
        </div>
      )}
    </Paged>
  );
}
export function Detail({ id }: { id: string }) {
  const { db, open, notify, refresh } = useApp();
  const r = db.resources.find((x) => x.id === id);
  if (!r) return <p>Resource unavailable</p>;
  return (
    <>
      <h2>{r.title}</h2>
      <Link className="link" to={destination(db, r.parent)}>
        {path(db, r.parent)}
      </Link>
      <small>Source · {r.source || "Campus Crack"}</small>
      {r.desc && <p>{r.desc}</p>}
      {r.type === "Code" ? (
        <>
          <div className="row between">
            <strong>{r.lang || "Code"}</strong>
            <button
              className="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(r.body || "");
                  notify("Copied code");
                } catch {
                  notify("Select the code and copy it manually.");
                }
              }}
            >
              <Copy />
              Copy code
            </button>
          </div>
          <pre className="source">{r.body}</pre>
        </>
      ) : r.body ? (
        <RichText text={r.body} />
      ) : null}
      <div className="row">
        <Actions r={r} full />
        {db.admin && (
          <>
            <button
              className="outline"
              onClick={() => open({ kind: "item", resource: r })}
            >
              Edit
            </button>
            <DeleteMaterial resource={r} full />
          </>
        )}
      </div>
    </>
  );
}

export function DeleteMaterial({
  resource: r,
  full = false,
}: {
  resource: Resource;
  full?: boolean;
}) {
  const { db, open, refresh, notify } = useApp();
  const [busy, setBusy] = useState(false);
  if (!db.admin) return null;
  async function remove() {
    if (
      busy ||
      !confirm(
        "Permanently delete “" +
          r.title +
          "” from " +
          path(db, r.parent) +
          "? This removes the material and its bookmarks for everyone.",
      )
    )
      return;
    setBusy(true);
    try {
      await removeItem(r.id);
      open(null);
      try {
        await refresh();
        notify("Deleted “" + r.title + "”");
      } catch {
        notify("Deleted. Reload the page to update this list.");
      }
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      type="button"
      className="danger delete-material"
      disabled={busy}
      onClick={remove}
      title={"Delete " + r.title}
      aria-label={"Delete " + r.title}
    >
      <Trash2 aria-hidden />
      {full ? "Delete" : <span>Delete</span>}
    </button>
  );
}
