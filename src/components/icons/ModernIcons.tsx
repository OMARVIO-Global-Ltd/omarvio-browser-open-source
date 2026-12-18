/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Modern Dual-Tone Geometric SVG Action Icons
 * Clean 1.75px rounded strokes with soft depth accents.
 */

import React from 'react';

interface IconProps {
  className?: string;
}

export const ModernDownloadIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 3v11.5" />
    <path d="M7.5 10.5L12 15l4.5-4.5" />
    <path d="M4.5 16.5v1.75A2.25 2.25 0 0 0 6.75 20.5h10.5a2.25 2.25 0 0 0 2.25-2.25V16.5" />
  </svg>
);

export const ModernTrashIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M4.5 6.5h15" />
    <path d="M9.5 6.5V4.75A1.25 1.25 0 0 1 10.75 3.5h2.5a1.25 1.25 0 0 1 1.25 1.25V6.5" />
    <path d="M6.75 6.5l.85 12A2 2 0 0 0 9.6 20.5h4.8a2 2 0 0 0 2-2l.85-12" />
    <path d="M10.25 10.75v5.5" />
    <path d="M13.75 10.75v5.5" />
  </svg>
);

export const ModernSendIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M20.5 4.2L10.2 14.5" />
    <path d="M20.5 4.2l-6.3 16.3-3.6-6.9-6.9-3.6L20.5 4.2z" />
  </svg>
);

export const ModernPlusIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

export const ModernShieldIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 2.75l7.25 3.1v5.65c0 4.65-3.05 8.75-7.25 9.95-4.2-1.2-7.25-5.3-7.25-9.95V5.85L12 2.75z" />
    <path d="M9.2 12.1l2 2 3.8-4" />
  </svg>
);

export const ModernShareIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="17.5" cy="5.5" r="2.5" />
    <circle cx="6.5" cy="12" r="2.5" />
    <circle cx="17.5" cy="18.5" r="2.5" />
    <path d="M8.7 10.7l6.6-3.9" />
    <path d="M8.7 13.3l6.6 3.9" />
  </svg>
);
