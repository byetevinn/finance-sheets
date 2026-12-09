import { useState } from "react";

/** Session-only collapse state of list groups (never persisted). */
export function useCollapsedGroups() {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      if (!n.delete(key)) n.add(key);
      return n;
    });
  return { collapsed, toggle, reset: () => setCollapsed(new Set()) };
}
