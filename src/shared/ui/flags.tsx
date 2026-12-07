/** Local SVG flags (no CDN). Decorative: the adjacent text carries the language name. */
export function BrazilFlag({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size * 1.4}
      height={size}
      viewBox="0 0 28 20"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="28" height="20" rx="2" fill="#009c3b" />
      <path d="M14 3 25 10 14 17 3 10z" fill="#ffdf00" />
      <circle cx="14" cy="10" r="4" fill="#002776" />
      <path
        d="M10.2 9.2c2.6-.5 5.5-.2 7.6 1.4"
        stroke="#fff"
        strokeWidth="0.9"
        fill="none"
      />
    </svg>
  );
}

export function UsFlag({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size * 1.4}
      height={size}
      viewBox="0 0 28 20"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="28" height="20" rx="2" fill="#fff" />
      {[0, 2, 4, 6, 8, 10, 12].map((i) => (
        <rect
          key={i}
          y={i * (20 / 13)}
          width="28"
          height={20 / 13}
          fill="#b22234"
        />
      ))}
      <rect width="12" height={20 * (7 / 13)} fill="#3c3b6e" />
      <rect
        x="0.5"
        y="0.5"
        width="27"
        height="19"
        rx="1.5"
        fill="none"
        stroke="#475569"
        strokeWidth="0.6"
      />
    </svg>
  );
}
