import { Link } from "react-router-dom";
import { useEffect, useState, type ReactNode } from "react";
import { Bookmark, Menu, X } from "lucide-react";
import { useApp } from "../lib/context";
export function Shell({ children }: { children: ReactNode }) {
  const { db, page, open } = useApp();
  const [menu, set] = useState(false);
  useEffect(() => {
    set(false);
  }, [page]);
  const routes = {
    home: "Home",
    placement: "Placement Crack",
    campus: "Campus Hub",
    contact: "Contact",
  };
  return (
    <>
      <header
        onKeyDown={(e) => {
          if (e.key === "Escape") set(false);
        }}
      >
        <div className="wrap bar">
          <Brand />
          <nav className={menu ? "open" : ""} onClick={() => set(false)}>
            {Object.entries(routes).map(([key, label]) => (
              <Link
                key={key}
                to={key === "home" ? "/" : "/" + key}
                className={page === key ? "active" : ""}
                aria-current={page === key ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="actions">
            <Link to="/saved" aria-label="Saved resources">
              <Bookmark fill={page === "saved" ? "currentColor" : "none"} />
            </Link>
            <button
              className="primary"
              id="account"
              onClick={() => {
                set(false);
                open({ kind: "account" });
              }}
            >
              {db.admin ? "Admin" : db.user ? "Account" : "Sign in"}
            </button>
            <button
              id="menu"
              aria-label="Navigation"
              aria-expanded={menu}
              onClick={() => set(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {children}
      <footer>
        <div className="wrap">
          <div className="row">
            <Link to="/campus">Campus Hub</Link>
            <Link to="/placement">Placement Crack</Link>
            <Link to="/copyright">Copyright</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/contact">Contact us</Link>
          </div>
          <p>© Campus Crack · Built by Dhaval Prajapati</p>
        </div>
      </footer>
    </>
  );
}

export function Brand() {
  return (
    <Link className="brand" to="/">
      <svg viewBox="0 0 44 42" aria-hidden="true">
        <path
          fill="#613bec"
          d="M1 12 22 2l21 10-21 10zM8 19l14 7 14-7v9l-14 8-14-8z"
        />
        <path fill="#9275ff" d="M22 26v10L8 28v-9z" />
        <path
          stroke="#603bea"
          strokeWidth="2.8"
          strokeLinecap="round"
          d="M41 13v12"
        />
      </svg>
      Campus<span>Crack</span>
    </Link>
  );
}
