import {
  useLayoutEffect,
  useState,
  useRef,
  useEffect,
  type FormEvent,
} from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Eye,
  EyeOff,
  LockKeyhole,
  UserRound,
  ShieldCheck,
} from "lucide-react";
import { Brand } from "../../components/Shell";
import { api } from "../../lib/catalog";
import "./auth.scss";

function PasswordField({
  signup,
  confirm = false,
}: {
  signup: boolean;
  confirm?: boolean;
}) {
  const [shown, toggle] = useState(false);
  const id = confirm ? "confirm" : "password";
  const label = confirm ? "Confirm password" : "Password";
  return (
    <div className="entry-field">
      <label htmlFor={id}>{label}</label>
      <div className="entry-input">
        <LockKeyhole aria-hidden />
        <input
          type={shown ? "text" : "password"}
          name={id}
          id={id}
          required
          minLength={signup ? 12 : 1}
          maxLength={128}
          autoComplete={signup ? "new-password" : "current-password"}
          placeholder={
            confirm
              ? "Re-enter your password"
              : signup
                ? "At least 12 characters"
                : "Enter your password"
          }
        />
        <button
          type="button"
          onClick={() => toggle(!shown)}
          aria-label={
            (shown ? "Hide " : "Show ") +
            (confirm ? "confirmation password" : "password")
          }
          aria-pressed={shown}
        >
          {shown ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}

function EntryForm({ register, from }: { register: boolean; from: string }) {
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const { confirm, ...fields } = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    if (register && fields.password !== confirm)
      return fail("The passwords don’t match.");
    setBusy(true);
    fail("");
    try {
      await api(register ? "auth/register" : "auth/login", "POST", fields);
      // Reload session-dependent data before returning to the requested page.
      window.location.replace(from);
    } catch (e) {
      fail((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <form
      className={"entry-form " + (register ? "signup-fields" : "signin-fields")}
      onSubmit={submit}
    >
      <div className="entry-title">
        <h1 tabIndex={-1} ref={heading}>
          {register ? "Create an account" : "Welcome back"}
          <span>.</span>
        </h1>
        <p>
          {register
            ? "Save notes and download study materials."
            : "Sign in to continue your preparation."}
        </p>
      </div>
      {register && (
        <div className="entry-field">
          <label htmlFor="name">Full name</label>
          <div className="entry-input">
            <UserRound aria-hidden />
            <input
              id="name"
              name="name"
              required
              maxLength={90}
              autoComplete="name"
              placeholder="Your full name"
            />
          </div>
        </div>
      )}
      <div className="entry-field">
        <label htmlFor="username">Username</label>
        <div className="entry-input">
          <AtSign aria-hidden />
          <input
            id="username"
            name="username"
            autoCapitalize="none"
            autoComplete="username"
            required
            minLength={3}
            maxLength={32}
            pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,31}"
            title="Use 3–32 characters. Start with a letter or number. Dots, hyphens and underscores are allowed."
            placeholder={register ? "Choose a username" : "Enter your username"}
          />
        </div>
      </div>
      <PasswordField signup={register} />
      {register && <PasswordField signup confirm />}
      {error && (
        <p className="entry-error" role="alert">
          {error}
        </p>
      )}
      <button className="primary entry-submit" disabled={busy}>
        {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
        <ArrowRight />
      </button>
      <p className="entry-switch">
        {register ? "Already have an account?" : "New to Campus Crack?"}{" "}
        <Link
          to={register ? "/login" : "/register"}
          replace
          state={{ from }}
          onClick={(e) => {
            if (busy) e.preventDefault();
          }}
        >
          {register ? "Sign in" : "Sign up"}
        </Link>
      </p>
    </form>
  );
}

export function AuthPage({ register }: { register: boolean }) {
  const route = useLocation();
  const card = useRef<HTMLDivElement>(null);
  const lastHeight = useRef(0);
  useLayoutEffect(() => {
    const element = card.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let resize: Animation | undefined;
    const stop = () => resize?.cancel();
    const height = element.offsetHeight;
    if (
      lastHeight.current &&
      lastHeight.current !== height &&
      !reduce.matches
    ) {
      resize = element.animate(
        [{ height: lastHeight.current + "px" }, { height: height + "px" }],
        { duration: 520, easing: "cubic-bezier(.4,0,.2,1)" },
      );
    }
    reduce.addEventListener("change", stop);
    window.scrollTo(0, 0);
    const observer = new ResizeObserver(() => {
      lastHeight.current = element.offsetHeight;
    });
    observer.observe(element);
    lastHeight.current = element.offsetHeight;
    return () => {
      observer.disconnect();
      reduce.removeEventListener("change", stop);
      stop();
    };
  }, [register]);
  const original = route.state?.from;
  const from =
    typeof original === "string" &&
    !/[\r\n\t]/.test(original) &&
    /^\/(?![\/\\])/.test(original) &&
    new URL(original, location.origin).origin === location.origin
      ? original
      : "/";
  useEffect(() => {
    const previous = document.title;
    document.title = (register ? "Sign up" : "Sign in") + " · Campus Crack";
    return () => {
      document.title = previous;
    };
  }, [register]);
  return (
    <main className={"entry-screen" + (register ? " joining" : "")}>
      <div className="entry-wrap">
        <div className="entry-nav">
          <Brand />
          <Link className="entry-back" to={from}>
            <ArrowLeft />
            {from === "/" ? "Back to home" : "Go back"}
          </Link>
        </div>
        <div className="entry-card" ref={card}>
          <div className="entry-art" aria-hidden="true">
            <div className="entry-sky" />
            <div className="entry-copy" key={register ? "right" : "left"}>
              <div className="entry-motto">
                Your campus.
                <br />
                <em>Your career.</em>
              </div>
              <p>One place to prepare.</p>
            </div>
            <img
              className="campus-main"
              src="/campus.png"
              alt=""
              width="1536"
              height="1024"
              fetchPriority="high"
            />
            <img
              className="campus-alt"
              src="/campus.png"
              alt=""
              width="1536"
              height="1024"
            />
          </div>
          <div className="entry-side">
            <EntryForm
              key={register ? "signup" : "signin"}
              register={register}
              from={from}
            />
          </div>
        </div>
        <div className="entry-foot">
          <Link to="/privacy">
            <ShieldCheck />
            Privacy
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/contact">Contact us</Link>
        </div>
      </div>
    </main>
  );
}
