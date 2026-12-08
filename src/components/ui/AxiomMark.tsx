export function AxiomMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="30"
        height="30"
        rx="8"
        fill="#FFD13B"
        stroke="#18181B"
        strokeWidth="2.2"
      />
      <path
        d="M17 8.5L24.5 24H9.5L17 8.5Z"
        fill="#FFFDF9"
        stroke="#18181B"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="17" cy="18.75" r="2.25" fill="#18181B" />
    </svg>
  );
}
