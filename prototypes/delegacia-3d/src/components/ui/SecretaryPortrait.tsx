// PROTOTYPE - NOT FOR PRODUCTION
/** Retrato provisório da secretária. Para a arte final, basta trocar o conteúdo por uma <img>. */
export function SecretaryPortrait({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" fill="#9cc4e8" />
      <path d="M14 34c-3-20 6-28 18-28s21 8 18 28l-2 14H16z" fill="#5a3323" />
      <path d="M8 64c1-12 10-16 24-16s23 4 24 16z" fill="#1e3a5f" />
      <path d="M24 47h16l-8 13z" fill="#fff" />
      <path d="M28 40h8v9l-4 4-4-4z" fill="#d9a585" />
      <ellipse cx="32" cy="29" rx="12" ry="14" fill="#e9bfa1" />
      <path d="M19 28c1-11 8-14 14-14 7 0 12 5 12 14-5-2-9-5-11-9-3 5-8 8-15 9z" fill="#5a3323" />
      <g fill="none" stroke="#1c222b" strokeWidth="1.4"><circle cx="27" cy="30" r="4" /><circle cx="37" cy="30" r="4" /><path d="M31 30h2" /></g>
      <circle cx="27" cy="30" r="1.3" fill="#1c222b" /><circle cx="37" cy="30" r="1.3" fill="#1c222b" />
      <path d="M28 37q4 3 8 0" fill="none" stroke="#a63d3d" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
