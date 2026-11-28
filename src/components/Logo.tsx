// The Prism R mark (Ralvana Blue tile, white R, teal leg).
export function Mark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Ralvana">
      <rect width="64" height="64" rx="16" fill="#3B5BFD" />
      <g fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 47V17h12.5a8.5 8.5 0 0 1 0 17H22" stroke="#ffffff" />
        <path d="M34 34l9.5 13" stroke="#14B8A6" />
      </g>
    </svg>
  );
}
