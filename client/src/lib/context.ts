import { createContext, useContext, useState } from "react";
import type { Catalog, Resource, Folder } from "./catalog";
export type Overlay =
  | { kind: "account" }
  | { kind: "detail"; id: string }
  | { kind: "item"; folder?: Folder; resource?: Resource; format?: string }
  | { kind: "folder"; folder?: Folder; create?: string }
  | { kind: "tips"; folder: Folder };
export type AppState = {
  db: Catalog;
  page: string;
  q: URLSearchParams;
  open: (o: Overlay | null) => void;
  view: (id: string) => void;
  refresh: () => Promise<void>;
  notify: (s: string) => void;
  recent: string[];
};
export const Context = createContext<AppState>(null!);
export const useApp = () => useContext(Context);
export function link(
  page: string,
  params: URLSearchParams,
  updates: Record<string, string | number>,
) {
  const query = new URLSearchParams(params);
  for (const [key, value] of Object.entries(updates))
    value ? query.set(key, String(value)) : query.delete(key);
  query.delete("id");
  return (
    (page === "library" ? "/search" : window.location.pathname) +
    (query.size ? "?" + query : "")
  );
}
export function useStored<T>(key: string, initial: T): [T, (next: T) => void] {
  const [value, set] = useState<T>(
    () => JSON.parse(localStorage.getItem(key) || "null") ?? initial,
  );
  return [
    value,
    (next: T) => {
      localStorage.setItem(key, JSON.stringify(next));
      set(next);
    },
  ];
}
