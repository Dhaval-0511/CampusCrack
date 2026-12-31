import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Users, Mail, Bookmark, History, KeyRound } from "lucide-react";
import { api } from "../../lib/catalog";
import { useApp } from "../../lib/context";

export function Account() {
  const { db, refresh, open } = useApp();

  const [change, setChange] = useState(false);
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const user = db.user;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const { confirm, ...fields } = data;
    if (confirm !== fields.password) return fail("The passwords don’t match.");
    setBusy(true);
    fail("");
    try {
      await api("auth/password", "POST", fields);

      await refresh();
      open(null);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (user && !change)
    return (
      <div className="stack account-links">
        <h2>{user.name}</h2>
        <p>
          @{user.username} ·{" "}
          {user.isOwner ? "Owner" : db.admin ? "Admin" : "Student"}
        </p>
        {user.isOwner && (
          <>
            <Link className="outline" to="/user-management">
              <Users />
              User Management
            </Link>
            <Link className="outline" to="/messages">
              <Mail />
              Contact messages
            </Link>
          </>
        )}
        <Link to="/saved">
          <Bookmark />
          Saved resources
        </Link>
        <Link to="/history">
          <History />
          Recently viewed
        </Link>
        <button onClick={() => setChange(true)}>
          <KeyRound />
          Change password
        </button>
        {error && <p role="alert">{error}</p>}
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api("auth/logout", "POST");
              location.replace("/");
            } catch (e) {
              fail((e as Error).message);
              setBusy(false);
            }
          }}
        >
          Sign out
        </button>
      </div>
    );
  return (
    <form onSubmit={submit} className="stack">
      <h2>Change password</h2>
      <label>
        Current password
        <input
          type="password"
          name="current"
          required
          autoComplete="current-password"
        />
      </label>
      <label>
        New password
        <input
          type="password"
          name="password"
          required
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
        />
      </label>
      <small>
        Use at least 12 characters. Choose a password unique to this site.
      </small>
      <label>
        Confirm password
        <input
          type="password"
          name="confirm"
          required
          autoComplete="new-password"
        />
      </label>
      {error && (
        <p className="danger" role="alert">
          {error}
        </p>
      )}
      <button className="primary" disabled={busy}>
        {busy ? "Please wait…" : "Update password"}
      </button>
      <button type="button" disabled={busy} onClick={() => setChange(false)}>
        Cancel
      </button>
    </form>
  );
}
