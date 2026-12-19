interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Jelly geometric monochrome brand mark with a soft light-purple accent.
 */
export function BrandMark({ size = 28, className = '' }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Jelly"
    >
      <rect x="1" y="1" width="30" height="30" rx="9" fill="#111111" />
      <path
        d="M18.5 9.5V19C18.5 21.4853 16.4853 23.5 14 23.5C12.1 23.5 10.6 22.3 10 20.6"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="10" r="2.75" fill="#A78BFA" />
    </svg>
  );
}
