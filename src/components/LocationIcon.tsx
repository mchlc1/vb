import React from 'react';
import { type LocationId } from '../game/locations';

interface LocationIconProps {
  location: LocationId;
  className?: string;
}

export const LocationIcon: React.FC<LocationIconProps> = ({
  location,
  className = 'w-4 h-4',
}) => {
  switch (location) {
    case 'majapahit_kotaraja':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M4 20h16v-2H4v2z" fill="#b45309" />
          <path
            d="M5 18v-7h3l1-4h6l1 4h3v7h-4v-5h-6v5H5z"
            fill="#9a3412"
            stroke="#fdba74"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M10 7l2-4 2 4" fill="#c2410c" stroke="#fed7aa" strokeWidth="1.1" />
        </svg>
      );
    case 'majapahit_desa':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path
            d="M3 14l9-7 9 7H3z"
            fill="#78350f"
            stroke="#bef264"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M6 14v5h12v-5" stroke="#d97706" strokeWidth="1.6" />
          <path d="M2 20c4-1.5 8 1.5 12 0s6-1 8 0" stroke="#84cc16" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'sengoku_bamboo':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M5 7h14M6.5 10.5h11" stroke="#ea580c" strokeWidth="2" strokeLinecap="round" />
          <path d="M8.5 10.5V20M15.5 10.5V20" stroke="#c2410c" strokeWidth="2" strokeLinecap="round" />
          <path d="M4 5v15M20 4v16" stroke="#65a30d" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M3 9l2-1.5M19 8l2-1.5" stroke="#84cc16" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'colosseum':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path
            d="M4 19h16v-8c0-2-2-4-8-4s-8 2-8 4v8z"
            fill="#78350f"
            stroke="#fcd34d"
            strokeWidth="1.2"
          />
          <path d="M8 19v-5a1.5 1.5 0 013 0v5M13 19v-5a1.5 1.5 0 013 0v5" stroke="#fde68a" strokeWidth="1.3" />
        </svg>
      );
  }
};
