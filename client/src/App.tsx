import { useState, useEffect, useRef } from "react";
import { Context, useStored, type Overlay } from "./lib/context";
import { state, type Catalog } from "./lib/catalog";
import { Shell } from "./components/Shell";
import { Home } from "./pages/Home";
import { Browse } from "./pages/Browse";
import { Account } from "./features/auth/Account";
import { Detail } from "./components/Resources";
import { Contact, Policy } from "./features/contact/Contact";
import { AuthPage } from "./features/auth/AuthPage";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Editor } from "./features/admin/Admin";
import { Directory } from "./pages/Directory";
import { X } from "lucide-react";

export default function Loader() {
  const [db, set] = useState<Catalog>();
  const [error, fail] = useState(false);
  async function refresh() {
    set(await state());
  }
  useEffect(() => {
    refresh().catch(() => fail(true));
    const expired = () => {
      void refresh().catch(() => fail(true));
    };
    window.addEventListener("expired", expired);
    return () => window.removeEventListener("expired", expired);
  }, []);
  if (!db)
    return (
      <div className="wrap page stack" role="status">
        {error ? (
          <>
            <h2>Couldn’t load Campus Crack</h2>
            <p>Check your connection to the catalog.</p>
            <button className="primary" onClick={() => location.reload()}>
              Try again
            </button>
          </>
        ) : (
          "Loading Campus Crack…"
        )}
      </div>
    );
  return <App key={db.user?.id || "guest"} db={db} refresh={refresh} />;
}
function App({ db, refresh }: { db: Catalog; refresh: () => Promise<void> }) {
  const route = useLocation();
  const page = route.pathname.split("/")[1] || "home";
  const q = new URLSearchParams(route.search);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const navigate = useNavigate();
  const authPage = ["login", "signin", "register", "signup"].includes(page);
  function open(next: Overlay | null) {
    if (next?.kind === "account" && !db.user) {
      setOverlay(null);
      navigate("/login", { state: { from: route.pathname + route.search } });
      return;
    }
    setOverlay(next);
  }
  const [message, notify] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [recent, setRecent] = useStored<string[]>(
    "cc-history-" + (db.user?.id || "guest"),
    [],
  );
  function view(id: string) {
    setRecent([id, ...recent.filter((i) => i !== id)].slice(0, 100));
    open({ kind: "detail", id });
  }
  useEffect(() => {
    open(null);
    if (!authPage) window.scrollTo(0, 0);
  }, [route.key]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => notify(""), 3500);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    if (overlay) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    }
  }, [overlay]);
  const home = !page || page === "home";
  const alert = (
    <div role="status" className="notice">
      {message}
    </div>
  );
  return (
    <Context.Provider
      value={{
        db,
        page: page || "home",
        q,
        open,
        view,
        refresh,
        notify,
        recent,
      }}
    >
      {authPage ? (
        db.user ? (
          <Navigate replace to="/" />
        ) : (
          <AuthPage register={page === "register" || page === "signup"} />
        )
      ) : (
        <Shell>
          <main>
            {home ? (
              <Home />
            ) : (
              <div className="wrap page stack">
                {page === "user-management" || page === "messages" ? (
                  <Directory key={page} messages={page === "messages"} />
                ) : page === "contact" ? (
                  <Contact />
                ) : page === "privacy" || page === "copyright" ? (
                  <Policy privacy={page === "privacy"} />
                ) : (
                  <Browse />
                )}
              </div>
            )}
          </main>
        </Shell>
      )}
      {overlay ? (
        <dialog
          ref={dialog}
          aria-label="Campus Crack"
          onCancel={() => open(null)}
          onClick={(e) => {
            if (
              e.target === dialog.current ||
              (e.target as Element).closest("a")
            )
              open(null);
          }}
        >
          <article className="stack">
            <button
              className="close"
              aria-label="Close"
              onClick={() => open(null)}
            >
              <X />
            </button>
            {overlay.kind === "account" ? (
              <Account />
            ) : overlay.kind === "detail" ? (
              <Detail id={overlay.id} />
            ) : db.admin ? (
              <Editor model={overlay} />
            ) : null}
            {alert}
          </article>
        </dialog>
      ) : (
        alert
      )}
    </Context.Provider>
  );
}
