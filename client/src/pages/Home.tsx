import { Categories } from "../features/placement/Categories";
import { Link } from "react-router-dom";
import { Sparkles, ArrowRight } from "lucide-react";
import { SearchBox } from "../components/Common";
import { Resources } from "../components/Resources";
import { useApp } from "../lib/context";
export function Home() {
  const { db } = useApp();
  return (
    <>
      <div className="hero">
        <img src="/campus.png" alt="" />
        <div className="wrap">
          <div className="badge">
            <Sparkles /> Built by Dhaval Prajapati
          </div>
          <h1>
            Your campus. Your career.
            <br />
            <span>One place to prepare.</span>
          </h1>
          <p>
            Explore placement prep, company-specific questions, coding
            resources, and semester notes — all in one place.
          </p>
          <SearchBox />
          <div className="row trends">
            <strong>Trending</strong>
            {["TCS NQT", "DBMS", "DSA", "Aptitude"].map((t) => (
              <Link key={t} to={"/search?q=" + encodeURIComponent(t)}>
                {t}
              </Link>
            ))}
          </div>
        </div>
      </div>
      <div className="wrap">
        <section>
          <h2>Explore resources</h2>
          <div className="grid">
            <Link className="path" to="/placement">
              <img src="/career.png" alt="" />
              <h3>Placement Crack</h3>
              <p>
                Get ready for aptitude tests, coding rounds, interviews, and
                company-specific prep.
              </p>
              <b className="inline">
                Explore placements <ArrowRight />
              </b>
            </Link>
            <Link className="path mint" to="/campus">
              <img src="/books.png" alt="" />
              <h3>Campus Hub</h3>
              <p>
                Find semester-wise notes, question papers, practical files, and
                study materials.
              </p>
              <b className="inline">
                Explore academics <ArrowRight />
              </b>
            </Link>
          </div>
        </section>
        <section>
          <h2>Popular categories</h2>
          <Categories />
        </section>
        <section className="stack">
          <div className="row between">
            <h2>Recently added</h2>
            <Link className="link" to="/search">
              View all <ArrowRight />
            </Link>
          </div>
          <Resources items={db.resources} size={10} />
        </section>
        <section className="panel tint founder stack">
          <div className="row">
            <span className="avatar">DP</span>
            <div>
              <strong>Dhaval Prajapati</strong>
              <small>Developer of Campus Crack</small>
            </div>
          </div>
          <h2>A note from me</h2>
          <p>
            When I was preparing for placements, I spent too much time looking
            for notes, questions and examples. I built Campus Crack so you can
            spend that time practising instead. Start with one topic today, and
            keep going. I’m rooting for you.
          </p>
          <Link className="link" to="/contact">
            Contact us <ArrowRight />
          </Link>
        </section>
      </div>
    </>
  );
}
