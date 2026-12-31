import { Link } from "react-router-dom";
import { useApp } from "../../lib/context";
import { destination, trail, type Folder } from "../../lib/catalog";
import { Building2, FolderOpen } from "lucide-react";
export function FolderCard({ x }: { x: Folder }) {
  const { db } = useApp();
  return (
    <Link key={x.id} className="tile" to={destination(db, x.id)}>
      <small>
        {x.kind === "Company" ? <Building2 /> : <FolderOpen />}
        {x.kind}
      </small>
      <h3>{x.name}</h3>
      <span>
        {db.folders.filter((y) => y.parent === x.id).length} folders ·{" "}
        {db.resources.filter((r) => trail(db, r.parent).includes(x)).length}{" "}
        resources
      </span>
    </Link>
  );
}
