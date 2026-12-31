import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, Link2 } from "lucide-react";
import { useApp, link } from "../lib/context";
import {
  campus,
  trail,
  path,
  destination,
  type Resource,
} from "../lib/catalog";
import { Controls } from "../features/admin/Admin";
import { Resources, DeleteMaterial } from "../components/Resources";
import { SearchBox, Paged, RichText } from "../components/Common";

const fields = {
  cat: "All categories",
  type: "All formats",
  topic: "All topics",
  lang: "All languages",
};
const filters = Object.keys(fields) as (keyof typeof fields)[];
export function Browse() {
  const { db, page, q, recent, open, view } = useApp();
  const navigate = useNavigate();
  const hub = page === "campus",
    place = page === "placement",
    tree = hub || place;
  const title =
    (
      {
        campus: "Campus Hub",
        placement: "Placement Crack",
        saved: "Saved resources",
        history: "Recently viewed",
      } as Record<string, string>
    )[page] || "Library";
  const f = tree
    ? db.folders.find(
        (x) =>
          destination(db, x.id) === window.location.pathname &&
          campus(db, x.id) === hub,
      )
    : undefined;
  if (page === "saved" && !db.user)
    return (
      <>
        <h1>Saved resources</h1>
        <button className="primary" onClick={() => open({ kind: "account" })}>
          Sign in to see saved resources
        </button>
      </>
    );
  const filtered = !!q.get("q") || filters.some((k) => q.get(k));
  const matches = (text: string) =>
    (q.get("q") || "")
      .toLowerCase()
      .split(/\s+/)
      .every((w) => text.toLowerCase().includes(w));
  let all = db.resources;
  if (tree)
    all = all.filter((r) =>
      f ? trail(db, r.parent).includes(f) : campus(db, r.parent) === hub,
    );
  if (page === "saved" || page === "history")
    all = (page === "saved" ? db.saved : recent)
      .map((id) => all.find((x) => x.id === id))
      .filter((r): r is Resource => !!r);
  const folders = db.folders.filter(
    (x) =>
      x.parent === (f?.id || "") && campus(db, x.id) === hub && matches(x.name),
  );
  const hasRow =
    f && ["Subject", "Folder", "Company", "Topic"].includes(f.kind);
  const links = all.filter((r) => r.parent === f?.id && r.type === "Link");
  const items = all.filter((r) =>
    filtered
      ? filters.every((k) => !q.get(k) || q.get(k) === r[k]) &&
        matches(
          [
            r.title,
            r.cat,
            r.topic,
            r.lang,
            r.desc,
            r.body,
            path(db, r.parent),
          ].join(" "),
        )
      : !f || (r.parent === f.id && (!hasRow || r.type !== "Link")),
  );
  return (
    <>
      {f ? (
        <>
          <div className="row crumbs">
            <Link to={"/" + page}>{title}</Link>
            {trail(db, f.id).map((x) => (
              <Link key={x.id} to={destination(db, x.id)}>
                <ChevronRight />
                {x.name}
              </Link>
            ))}
          </div>
          <h1>{f.name}</h1>
        </>
      ) : tree ? (
        <div className={"banner " + (hub ? "mint" : "")}>
          <img src={hub ? "/books.png" : "/career.png"} alt="" />
          <h1>{title}</h1>
          <p>
            {hub
              ? "Choose a department, semester and subject."
              : "Practise for each stage of your placement."}
          </p>
        </div>
      ) : (
        <h1>{title}</h1>
      )}
      {db.admin && tree && <Controls folder={f} />}
      {place && !f && <Categories />}
      <SearchBox />
      <div className="row filters" id="filters">
        {filters.map((k) => {
          const options = Array.from(
            new Set(all.map((r) => r[k]).filter(Boolean)),
          ) as string[];
          return options.length > 1 || q.get(k) ? (
            <select
              key={k}
              value={q.get(k) || ""}
              aria-label={fields[k]}
              onChange={(e) =>
                navigate(
                  link(page, q, {
                    [k]: e.target.value,
                    n: 0,
                    folders: 0,
                    links: 0,
                  }),
                )
              }
            >
              <option value="">{fields[k]}</option>
              {options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ) : null;
        })}
        {filtered && (
          <Link className="link" to={f ? destination(db, f.id) : "/" + page}>
            Clear filters
          </Link>
        )}
      </div>
      {tree && (hub || f) && folders.length > 0 && (
        <Paged items={folders} param="folders" size={12}>
          {(slice) => (
            <div
              className={"folders " + (f?.name === "Aptitude" ? "topics" : "")}
            >
              {slice.map((x) => (
                <FolderCard key={x.id} x={x} />
              ))}
            </div>
          )}
        </Paged>
      )}
      {f?.kind === "Company" && (
        <div className="panel tint stack">
          <h3>Resources & tips</h3>
          <RichText text={f.tips || "No tips yet."} />
          {db.admin && (
            <button
              className="outline"
              onClick={() => open({ kind: "tips", folder: f })}
            >
              Edit resources & tips
            </button>
          )}
        </div>
      )}
      {hasRow && !filtered && (
        <details
          key={f.id}
          className="panel"
          open={q.has("links") || undefined}
        >
          <summary>Resources · {links.length}</summary>
          <div className="stack">
            {db.admin && (
              <button
                className="outline"
                onClick={() =>
                  open({ kind: "item", folder: f, format: "Link" })
                }
              >
                Add link
              </button>
            )}
            {links.length ? (
              <Paged items={links} param="links" size={12}>
                {(slice) => (
                  <div className="folders">
                    {slice.map((r) => (
                      <div className="link-card" key={r.id}>
                        <button className="tile" onClick={() => view(r.id)}>
                          <Link2 />
                          <strong>{r.title}</strong>
                          <small>
                            {r.url
                              ? new URL(r.url).hostname
                              : "Sign in to open"}
                          </small>
                        </button>
                        <DeleteMaterial resource={r} />
                      </div>
                    ))}
                  </div>
                )}
              </Paged>
            ) : (
              <p>No links yet.</p>
            )}
          </div>
        </details>
      )}
      <h2>
        {filtered
          ? "Search results"
          : tree && !f
            ? "All resources"
            : "Materials"}{" "}
        · {items.length}
      </h2>
      <Resources items={items} />
    </>
  );
}

import { FolderCard } from "../features/campus/FolderCard";
import { Categories } from "../features/placement/Categories";
