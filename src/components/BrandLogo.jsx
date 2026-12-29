export default function BrandLogo({ variant = 'badge', height = 34, className = '' }) {
  if (variant === 'mark') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 210 104"
        height={height}
        style={{ width: 'auto', display: 'block' }}
        className={className}
        role="img"
        aria-label="CN."
      >
        <path
          fill="currentColor"
          d="M88.6 39A45 52 0 1 0 88.6 65H66A23 32 0 1 1 66 39Z"
        />
        <path
          fill="currentColor"
          d="M97 102V2h23l38 66V2h21v100h-23l-38-66v66Z"
        />
        <circle cx="198" cy="90" r="12" fill="var(--cn-accent, #86BC25)" />
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={height}
      height={height}
      style={{ display: 'block', flexShrink: 0 }}
      className={className}
      role="img"
      aria-label="CN."
    >
      <rect width="256" height="256" rx="56" fill="#000000" />
      <g transform="translate(23 76)">
        <path
          fill="#FFFFFF"
          d="M88.6 39A45 52 0 1 0 88.6 65H66A23 32 0 1 1 66 39Z"
        />
        <path
          fill="#FFFFFF"
          d="M97 102V2h23l38 66V2h21v100h-23l-38-66v66Z"
        />
        <circle cx="198" cy="90" r="12" fill="#86BC25" />
      </g>
    </svg>
  );
}