interface LogoProps {
  size?: number;
}

/**
 * Envelope + reply arrow brand icon in #8b80f9.
 */
export function Logo({ size = 26 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="X Chat Buddy logo"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="9" fill="#8B80F9" />
      {/* Envelope body */}
      <rect x="7" y="13" width="20" height="14" rx="2.5" fill="#FFFFFF" />
      {/* Envelope flap & fold lines */}
      <path
        d="M8.5 14.5L17 20.5L25.5 14.5M8.5 25.5L14 20M25.5 25.5L20 20"
        stroke="#8B80F9"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Curved reply arrow at top right */}
      <path
        d="M29 17.5C29 12.2 25.2 9.2 20.2 9.2H19V6.8L14.2 10.6L19 14.4V12H20.2C23.5 12 26.2 13.8 26.2 17.5H29Z"
        fill="#FFFFFF"
        stroke="#8B80F9"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
