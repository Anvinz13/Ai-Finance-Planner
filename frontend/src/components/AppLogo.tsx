import { useId } from 'react';

interface AppLogoProps {
  size?: number;
  className?: string;
}

export function AppLogo({ size = 28, className }: AppLogoProps) {
  const uid = useId();
  const bgId = `${uid}-bg`;
  const sparkId = `${uid}-spark`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id={sparkId} x1="40" y1="12" x2="52" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#4ade80" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect x="14" y="34" width="7" height="14" rx="2.5" fill="#ffffff" fillOpacity="0.7" />
      <rect x="25" y="26" width="7" height="22" rx="2.5" fill="#ffffff" fillOpacity="0.88" />
      <rect x="36" y="18" width="7" height="30" rx="2.5" fill="#ffffff" />
      <path
        d="M15 29L27 20L36 23L48 12"
        stroke="#4ade80"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M49 9L50.6 13.4L55 15L50.6 16.6L49 21L47.4 16.6L43 15L47.4 13.4L49 9Z"
        fill={`url(#${sparkId})`}
      />
    </svg>
  );
}
