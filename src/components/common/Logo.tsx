import React from 'react';

/**
 * DealForge CRM brand mark: a white anvil with a forge spark on an indigo
 * gradient tile. Used in the sidebar, login screen and README.
 */
export const LogoMark: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="dealforge-logo-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop stopColor="#6366F1" />
        <stop offset="1" stopColor="#4338CA" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="16" fill="#4F46E5" />
    <rect width="64" height="64" rx="16" fill="url(#dealforge-logo-bg)" />
    <path
      fill="#FFFFFF"
      d="M10 22h30c5 0 9 2 12 5l-3.5 4.5c-1.5 1.5-3.5 2.5-6 2.5h-6v5H42l5 7H17l5-7h5.5v-5H21.5C16 34 11.5 30.5 10 25.5V22Z"
    />
    <path
      fill="#FBBF24"
      d="M47 7.5c.5 3.6 1.9 5 5.5 5.5-3.6.5-5 1.9-5.5 5.5-.5-3.6-1.9-5-5.5-5.5 3.6-.5 5-1.9 5.5-5.5Z"
    />
  </svg>
);

export default LogoMark;
