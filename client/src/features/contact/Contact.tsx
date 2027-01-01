import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Brand } from "../../components/Shell";
import { api } from "../../lib/catalog";
import { useApp } from "../../lib/context";
import "./contact.scss";

export function Contact() {
  const { db } = useApp();
  const [busy, setBusy] = useState(false);
  const [message, set] = useState("");
  return (
    <main className="entry-screen contact-screen">
      <title>Contact us · Campus Crack</title>
      <div className="entry-wrap">
        <div className="entry-nav">
          <Brand />
          <Link className="entry-back" to="/">
            <ArrowLeft />
            Back to home
          </Link>
        </div>
        <div className="entry-card">
          <section className="contact-profile">
            <img
              src="/dhaval.jpeg"
              alt="Dhaval Prajapati"
              width="186"
              height="186"
            />
            <h2>Dhaval Prajapati</h2>
            <strong>Developer of Campus Crack</strong>
            <p>
              I built Campus Crack to make placement prep easier. What would
              help you most?
            </p>
            {db.contact && (
              <a className="link" href={"mailto:" + db.contact}>
                {db.contact}
              </a>
            )}
          </section>
          <div className="entry-side">
            <form
              className="entry-form"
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
              <div className="entry-title">
                <h1>
                  Contact us<span>.</span>
                </h1>
                <p>
                  Have a question, a suggestion or a broken link to report? Send
                  me a message.
                </p>
              </div>
              <div>
                <label htmlFor="contact-name">Full name</label>
                <div className="entry-input">
                  <UserRound aria-hidden="true" />
                  <input
                    id="contact-name"
                    required
                    name="name"
                    autoComplete="name"
                    placeholder="Enter your full name"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="contact-email">Email address</label>
                <div className="entry-input">
                  <AtSign aria-hidden="true" />
                  <input
                    id="contact-email"
                    required
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="Enter your email address"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="contact-message">Message</label>
                <textarea
                  id="contact-message"
                  required
                  name="message"
                  maxLength={5000}
                  rows={4}
                  placeholder="Write your message here..."
                />
              </div>
              <button
                className="primary entry-submit"
                disabled={busy}
                type="submit"
              >
                {busy ? "Sending…" : "Send message"}{" "}
                <ArrowRight aria-hidden="true" />
              </button>
              <p role="status">{message}</p>
            </form>
          </div>
        </div>
        <div className="entry-foot">
          <Link to="/privacy">
            <ShieldCheck />
            Privacy
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/campus">Campus Hub</Link>
        </div>
      </div>
    </main>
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
