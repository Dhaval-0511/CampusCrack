import { useState } from "react";
import { api } from "../../lib/catalog";
import { Link } from "react-router-dom";
import Button from "react-bootstrap/Button";
import { useApp } from "../../lib/context";
export function Contact() {
  const { db } = useApp();
  const [busy, setBusy] = useState(false);
  const [message, set] = useState("");
  return (
    <>
      <h1>Contact us</h1>
      <div className="grid">
        <div className="panel tint stack developer-card">
          <img
            src="/dhaval.jpeg"
            alt="Dhaval Prajapati"
            width="736"
            height="736"
          />
          <h3>Dhaval Prajapati</h3>
          {db.contact && (
            <a className="link" href={"mailto:" + db.contact}>
              {db.contact}
            </a>
          )}
        </div>
        <form
          className="panel stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            setBusy(true);
            set("");
            try {
              await api(
                "contact",
                "POST",
                Object.fromEntries(new FormData(form)),
              );
              form.reset();
              set(
                "Your message was delivered to Dhaval’s inbox on Campus Crack.",
              );
            } catch (e) {
              set((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <input hidden name="website" defaultValue="" autoComplete="off" />
          <label>
            Name
            <input required name="name" autoComplete="name" />
          </label>
          <label>
            Email
            <input required type="email" name="email" autoComplete="email" />
          </label>
          <label>
            Message
            <textarea required name="message" rows={6} />
          </label>
          <p role="status">{message}</p>
          <Button disabled={busy} type="submit">
            {busy ? "Sending…" : "Send message"}
          </Button>
        </form>
      </div>
    </>
  );
}
export function Policy({ privacy }: { privacy: boolean }) {
  return (
    <>
      <h1>{privacy ? "Privacy" : "Copyright & takedowns"}</h1>
      <div className="panel stack">
        {privacy ? (
          <p>
            Campus Crack stores account details, bookmarks and messages on its
            server. Viewing history is stored in your browser. Your session uses
            an HTTP-only cookie. Contact Dhaval to request account deletion.
          </p>
        ) : (
          <p>
            Share only your own work or material you have permission to
            distribute. To report an item, send its title, page address and
            details of the rights involved to Dhaval for review.
          </p>
        )}
        <Link className="link" to="/contact">
          Contact us
        </Link>
      </div>
    </>
  );
}
