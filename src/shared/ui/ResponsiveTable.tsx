import type { ReactNode } from "react";

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  align?: "start" | "end";
}

export interface ResponsiveTableProps<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
}

/** Table from md up; stacked label/value cards below md. Same data, same semantics. */
export function ResponsiveTable<T>({
  caption,
  columns,
  rows,
  rowKey,
}: ResponsiveTableProps<T>) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-[var(--color-border)]">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={`p-3 font-semibold ${c.align === "end" ? "text-right" : ""}`}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={rowKey(r)}
                className="border-b border-[var(--color-border-subtle)]"
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`p-3 ${c.align === "end" ? "text-right" : ""}`}
                  >
                    {c.render(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul
        aria-label={caption}
        className="m-0 grid list-none gap-3 p-0 md:hidden"
      >
        {rows.map((r) => (
          <li
            key={rowKey(r)}
            className="rounded-xl border border-[var(--color-border)] p-3"
          >
            <dl className="m-0 grid gap-2">
              {columns.map((c) => (
                <div key={c.key} className="flex justify-between gap-4">
                  <dt className="text-sm text-[var(--color-muted)]">
                    {c.header}
                  </dt>
                  <dd className="m-0 text-right text-sm">{c.render(r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
