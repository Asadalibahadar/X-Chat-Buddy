interface LogoProps {
  size?: number;
}

export function Logo({ size = 26 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="X Chat Buddy logo"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="#0F172A" />
      <path
        d="M9.5 10.5H22.5C23.6046 10.5 24.5 11.3954 24.5 12.5V19.5C24.5 20.6046 23.6046 21.5 22.5 21.5H14.5L10 24.5V21.5H9.5C8.39543 21.5 7.5 20.6046 7.5 19.5V12.5C7.5 11.3954 8.39543 10.5 9.5 10.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M12.5 14L19.5 18M19.5 14L12.5 18"
        stroke="#2563EB"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
