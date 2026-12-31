import { Link } from "react-router-dom";
import { useApp } from "../../lib/context";
import { destination } from "../../lib/catalog";
import {
  Target,
  CodeXml,
  MessagesSquare,
  Speech,
  Map,
  BriefcaseBusiness,
  BookOpen,
  Files,
} from "lucide-react";
export function Categories() {
  const { db } = useApp();
  const icons = [
    Target,
    CodeXml,
    MessagesSquare,
    Speech,
    Map,
    BriefcaseBusiness,
    BookOpen,
    Files,
  ];
  const items = db.folders
    .filter((f) => f.kind === "Track")
    .map((f) => ({ name: f.name, url: destination(db, f.id) }));
  return (
    <div className="tiles">
      {items.map(({ name, url }, i) => {
        const Icon = icons[i] || Files;
        return (
          <Link key={url} className="tile category" to={url}>
            <Icon />
            {name}
          </Link>
        );
      })}
    </div>
  );
}
