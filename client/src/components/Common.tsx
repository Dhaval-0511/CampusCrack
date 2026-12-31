import { Link, useNavigate } from "react-router-dom";
import { useEffect, type ReactNode } from "react";
import {
  ArrowRight,
  Search,
  Target,
  CodeXml,
  MessagesSquare,
  Speech,
  Map,
  BriefcaseBusiness,
  BookOpen,
  Files,
} from "lucide-react";
import { useApp, link } from "../lib/context";
import { destination } from "../lib/catalog";
export function SearchBox() {
  const navigate = useNavigate();
  const { q, page } = useApp();
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        const value = String(new FormData(e.currentTarget).get("query")).trim();
        navigate(
          page === "home"
            ? link("library", new URLSearchParams(), { q: value })
            : link(page, q, { q: value, n: 0, folders: 0, links: 0 }),
        );
      }}
    >
      <Search />
      <input
        key={q.get("q")}
        name="query"
        type="search"
        aria-label="Search resources"
        placeholder="Search notes, companies, topics..."
        defaultValue={q.get("q") || ""}
      />
      <button aria-label="Search" className="primary">
        <ArrowRight />
      </button>
    </form>
  );
}
export function Paged<T>({
  items,
  children,
  size = 10,
  param = "n",
}: {
  items: T[];
  children: (slice: T[]) => ReactNode;
  size?: number;
  param?: string;
}) {
  const navigate = useNavigate();
  const { page, q } = useApp();
  const total = Math.max(1, Math.ceil(items.length / size));
  const n = Math.max(1, Math.min(total, parseInt(q.get(param) || "1") || 1));
  const turn = (number: number, label: string) => (
    <Link className="chip" to={link(page, q, { [param]: number })}>
      {label}
    </Link>
  );
  useEffect(() => {
    if (q.has(param) && Number(q.get(param)) !== n)
      navigate(link(page, q, { [param]: n }), { replace: true });
  }, [n, param, page, q.toString()]);
  return (
    <>
      {children(items.slice((n - 1) * size, n * size))}
      {total > 1 && (
        <div className="row pager">
          {n > 1 && turn(n - 1, "← Previous")} Page {n} of {total}{" "}
          {n < total && turn(n + 1, "Next →")}
        </div>
      )}
    </>
  );
}
export function RichText({ text }: { text: string }) {
  return (
    <div className="prose">
      {text.split(/(https?:\/\/[^\s]+)/gi).map((part, i) =>
        i % 2 ? (
          <a
            className="link"
            key={i}
            target="_blank"
            rel="noopener noreferrer"
            href={part}
          >
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </div>
  );
}
