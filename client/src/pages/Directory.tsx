import { useState, useEffect } from "react";
import { useApp } from "../lib/context";
import { api, type User } from "../lib/catalog";
import { ShieldCheck, Users, Mail } from "lucide-react";
type Message = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  message: string;
};
type Row = Message | (User & { createdAt: string });
export function Directory({ messages }: { messages: boolean }) {
  const { db, notify, open } = useApp();
  const [page, turn] = useState(1);
  const [q, search] = useState("");
  const [total, count] = useState(0);
  const [rows, set] = useState<Row[]>([]);
  const [busy, loading] = useState(true);
  const [saving, save] = useState(false);
  const [error, fail] = useState("");
  const [version, reload] = useState(0);
  useEffect(() => {
    if (!db.user?.isOwner) return;
    let active = true;
    loading(true);
    fail("");
    api<{ data: Row[]; total: number }>(
      "admin/" +
        (messages ? "messages" : "users") +
        "?page=" +
        page +
        "&limit=10" +
        (q ? "&q=" + encodeURIComponent(q) : ""),
    )
      .then((data) => {
        if (active) {
          set(data.data);
          count(data.total);
        }
      })
      .catch((e) => {
        if (active) fail(e.message);
      })
      .finally(() => {
        if (active) loading(false);
      });
    return () => {
      active = false;
    };
  }, [q, page, messages, version, db.user?.isOwner]);
  if (!db.user)
    return (
      <button className="primary" onClick={() => open({ kind: "account" })}>
        Sign in
      </button>
    );
  if (!db.user.isOwner) return <h2>Only the owner can access this page.</h2>;
  async function update(user: User, key: "role" | "status", value: string) {
    if (
      !confirm(
        "Change " +
          user.name +
          "’s " +
          key +
          " to " +
          value.toLowerCase() +
          "? This signs them out.",
      )
    )
      return;
    save(true);
    try {
      await api("admin/users/" + user.id, "PATCH", { [key]: value });
      notify("Account updated");
      reload((v) => v + 1);
    } catch (e) {
      notify((e as Error).message);
    } finally {
      save(false);
    }
  }
  return (
    <>
      <div className="panel tint stack">
        <div className="row">
          <ShieldCheck />
          Owner access
        </div>
        <h1>{messages ? "Contact messages" : "User Management"}</h1>
        <p>
          {messages
            ? "Messages received through Contact Us."
            : "Admins can manage study materials. Only you can change roles and account access. Blocked and inactive accounts cannot sign in."}
        </p>
      </div>
      {!messages && (
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            turn(1);
            search(String(new FormData(e.currentTarget).get("q")).trim());
          }}
        >
          <Users />
          <input
            name="q"
            type="search"
            maxLength={90}
            placeholder="Find a name or username"
            aria-label="Search users"
          />
          <button
            className="primary"
            style={{ width: "auto", padding: "0 16px" }}
          >
            Search
          </button>
        </form>
      )}
      {busy ? (
        <p role="status">Loading…</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          <h2>
            {total} {messages ? "messages" : "accounts"}
          </h2>
          {rows.map((r) =>
            "message" in r ? (
              <section className="panel stack" key={r.id}>
                <strong>{r.name}</strong>
                <small>{new Date(r.createdAt).toLocaleString()}</small>
                <a className="link" href={"mailto:" + r.email}>
                  <Mail />
                  {r.email}
                </a>
                <p className="prose">{r.message}</p>
              </section>
            ) : (
              <div className="panel user-record" key={r.id}>
                <div>
                  <strong>{r.name}</strong>
                  <small>
                    @{r.username} · Joined{" "}
                    {new Date(r.createdAt).toLocaleDateString()}
                  </small>
                </div>
                {r.isOwner ? (
                  <span className="badge">
                    <ShieldCheck />
                    Owner · Admin
                  </span>
                ) : (
                  <>
                    <label>
                      Role
                      <select
                        aria-label={"Role for " + r.username}
                        value={r.role}
                        disabled={saving}
                        onChange={(e) => update(r, "role", e.target.value)}
                      >
                        <option value="STUDENT">Normal user</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                    </label>
                    <label>
                      Access
                      <select
                        aria-label={"Access for " + r.username}
                        value={r.status}
                        disabled={saving}
                        onChange={(e) => update(r, "status", e.target.value)}
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="BLOCKED">Blocked</option>
                        <option value="INACTIVE">Inactive</option>
                      </select>
                    </label>
                  </>
                )}
              </div>
            ),
          )}
          {total > 10 && (
            <div className="row pager">
              <button
                disabled={page === 1}
                className="chip"
                onClick={() => turn(page - 1)}
              >
                Previous
              </button>
              Page {page} of {Math.ceil(total / 10)}
              <button
                className="chip"
                disabled={page * 10 >= total}
                onClick={() => turn(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
