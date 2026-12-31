// PROTOTYPE - NOT FOR PRODUCTION
/** Baú do prêmio do dia: fechado enquanto falta tarefa, aberto e com brilho quando o dia se completa. */
export function Chest({ open, className = '' }: { open: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 64 60" aria-hidden className={`shrink-0 ${className}`} strokeLinejoin="round">
      {open ? (
        <>
          <path d="M8 28 12 11q1-5 6-5h28q5 0 6 5l4 17z" fill="#8a4b22" stroke="#4a2511" strokeWidth="2.5" />
          <path d="M14 28 17 14q.6-3 4-3h22q3.4 0 4 3l3 14z" fill="#5b2d14" />
          <path d="M10 30q22-15 44 0z" fill="#fff3b0" />
          <path d="M14 31q5-8 10-5 4-6 9-2 6-4 9 2 6-1 8 5z" fill="#ffc928" stroke="#c27803" strokeWidth="1.5" />
        </>
      ) : (
        <>
          <path d="M8 31V22q0-13 13-13h22q13 0 13 13v9z" fill="#a65d2b" stroke="#4a2511" strokeWidth="2.5" />
          <path d="M11 21q1-9 10-9h22q9 0 10 9z" fill="#c4783d" />
          <path d="M16 10v21M48 10v21" stroke="#4a2511" strokeWidth="8" />
          <path d="M16 11v20M48 11v20" stroke="#fbbf24" strokeWidth="4.5" />
        </>
      )}
      <path d="M7 30h50v19q0 4-4 4H11q-4 0-4-4z" fill="#a65d2b" stroke="#4a2511" strokeWidth="2.5" />
      <path d="M9 42h46" stroke="#7c3f1a" strokeWidth="2" />
      <path d="M16 30v23M48 30v23" stroke="#4a2511" strokeWidth="8" />
      <path d="M16 31v21M48 31v21" stroke="#fbbf24" strokeWidth="4.5" />
      <path d="M7 32h50" stroke="#fbbf24" strokeWidth="4" />
      <rect x="26" y="28" width="12" height="13" rx="3" fill="#fde68a" stroke="#4a2511" strokeWidth="2" />
      <path d="M32 33v4" stroke="#4a2511" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
