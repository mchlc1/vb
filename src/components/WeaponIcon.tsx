import React from 'react';
import { type WeaponId } from '../game/weapons';

interface WeaponIconProps {
  weapon: WeaponId;
  className?: string;
}

export const WeaponIcon: React.FC<WeaponIconProps> = ({ weapon, className = 'w-5 h-5' }) => {
  switch (weapon) {
    case 'sica':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M4 20l4.5-4.5M7 13.5l3.5 3.5" stroke="#d97706" strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M9 15l5.5-5.5C17 7 18.5 5 18 3c2 2.5 1.5 6-1.5 9L11 17z"
            fill="#e2e8f0"
            stroke="#451a03"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'trident':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M4 20L15 9" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M12.5 6.5l5 5M15 9l5.5-5.5M12.5 6.5L16.5 2.5M17.5 11.5L21.5 7.5"
            stroke="#e2e8f0"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'hasta':
    case 'tombak':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M3.5 20.5L15 9" stroke="#b45309" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M13 7l7.5-3.5L17 11l-2.2-1.8z"
            fill="#e2e8f0"
            stroke="#451a03"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'keris':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M4 20l3.5-3.5M6 14l4 4" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M8.5 15.5c1.5-2 1-3.5 2.8-5 1.7-1.4 2.2-2.8 4.2-4.2L20 3.5l-2.4 4.8c-1.5 1.8-3.1 2-4.6 3.7-1.5 1.7-1.8 3.2-3.5 4.5z"
            fill="#e2e8f0"
            stroke="#451a03"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'golok':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M4 20l4-4" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M7.5 15.5l8-8.5c1.5-1.5 3.5-2 4.5-2.5-.5 2.5-1.8 5.2-4.2 7.8l-5.5 5.2-2.8-2z"
            fill="#e2e8f0"
            stroke="#451a03"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'katana':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M4 20l3.5-3.5M6.5 14.5l3 3" stroke="#1e293b" strokeWidth="2.3" strokeLinecap="round" />
          <path
            d="M8.5 15.5c3.5-3.2 6.8-6.8 11-11.8-.8 3.6-4.2 7.5-9.5 12.8z"
            fill="#f1f5f9"
            stroke="#475569"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="16" r="1.4" fill="#d97706" />
        </svg>
      );
    case 'yari':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M3 21L15 9" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M13.5 7.5l3 3" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M14.5 9.5L21 3l-4.5 8-2-1.5z"
            fill="#e2e8f0"
            stroke="#451a03"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'pedang':
    case 'gladius':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M4 20l4-4M6.5 14l3.5 3.5" stroke="#d97706" strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M8.5 15.5l8.5-8.5L20 4l-3 3-8.5 8.5z"
            fill="#e2e8f0"
            stroke="#451a03"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M9 15l9-9 2-2-2 2-9 9" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
};
