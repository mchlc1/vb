import React from 'react';
import { type CharacterId } from '../game/characters';

interface CharacterIconProps {
  character: CharacterId;
  className?: string;
}

export const CharacterIcon: React.FC<CharacterIconProps> = ({
  character,
  className = 'w-4 h-4',
}) => {
  switch (character) {
    case 'thraex':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M5 12c0-4 3-7 7-7s7 3 7 7v5l-3 2H8l-3-2v-5z" fill="#b45309" stroke="#fde68a" strokeWidth="1.4" />
          <path d="M12 2c2 0 4 1.5 4 3.5H8C8 3.5 10 2 12 2z" fill="#f59e0b" />
          <path d="M8 13h8" stroke="#451a03" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'retiarius':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <circle cx="12" cy="10" r="4.5" fill="#0f766e" stroke="#5eead4" strokeWidth="1.5" />
          <path d="M5 20c1.5-3.5 4-5 7-5s5.5 1.5 7 5" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 5l4 4" stroke="#2dd4bf" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'hoplomachus':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M7 4c3-2 7-2 10 0l-1 3H8L7 4z" fill="#a855f7" />
          <path d="M6 12c0-3.8 2.6-6 6-6s6 2.2 6 6v5l-6 3-6-3v-5z" fill="#64748b" stroke="#e2e8f0" strokeWidth="1.4" />
          <path d="M12 11v6M9 13h6" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'jawa_pengembara':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <circle cx="12" cy="10" r="4.5" fill="#92400e" stroke="#fcd34d" strokeWidth="1.3" />
          <path d="M7 8c1.5-3 8.5-3 10 0" stroke="#1c1917" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M6 20c1.5-3.5 4-4.8 6-4.8s4.5 1.3 6 4.8" fill="#78350f" stroke="#d97706" strokeWidth="1.4" />
        </svg>
      );
    case 'jawa_prajurit':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <circle cx="12" cy="10" r="4.5" fill="#7c2d12" stroke="#fdba74" strokeWidth="1.3" />
          <path d="M7.5 9h9" stroke="#dc2626" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M6 20l2-5h8l2 5" fill="#9a3412" stroke="#fed7aa" strokeWidth="1.3" />
        </svg>
      );
    case 'jawa_pandai':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <circle cx="12" cy="9.5" r="4.2" fill="#78350f" stroke="#fbbf24" strokeWidth="1.3" />
          <path d="M5 19c1-3 3.5-4.5 7-4.5s6 1.5 7 4.5" fill="#44403c" stroke="#f59e0b" strokeWidth="1.4" />
          <path d="M16 14l4 4" stroke="#d97706" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'jawa_pengawal':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <circle cx="12" cy="10" r="4.3" fill="#3f6212" stroke="#bef264" strokeWidth="1.3" />
          <path d="M7.5 8.5h9" stroke="#ca8a04" strokeWidth="2" strokeLinecap="round" />
          <path d="M6 20c1.5-3.3 4-4.5 6-4.5s4.5 1.2 6 4.5" stroke="#84cc16" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'samurai_ronin':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <circle cx="12" cy="9.5" r="4.2" fill="#d6a784" stroke="#60a5fa" strokeWidth="1.2" />
          <path d="M7.8 8.5c1.2-3 7.2-3 8.4 0" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M5.5 20l2-5.5h9l2 5.5" fill="#1e3a8a" stroke="#1e293b" strokeWidth="1.5" />
          <path d="M9.5 14.5l2.5 3.5 2.5-3.5" stroke="#0f172a" strokeWidth="1.6" />
        </svg>
      );
    case 'samurai_guardian':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M6 11c0-3.5 2.6-6 6-6s6 2.5 6 6v3H6v-3z" fill="#3f2b22" stroke="#f59e0b" strokeWidth="1.3" />
          <path d="M9 4.5l3 2.5 3-2.5" stroke="#fbbf24" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M5 20l2-5h10l2 5" fill="#7f1d1d" stroke="#fca5a5" strokeWidth="1.3" />
        </svg>
      );
    case 'murmillo':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
          <path d="M9 3h6l1 3H8l1-3z" fill="#2563eb" />
          <path d="M5 12c0-3.8 3-6.5 7-6.5s7 2.7 7 6.5v4.5l-3 2.5H8l-3-2.5V12z" fill="#b45309" stroke="#fcd34d" strokeWidth="1.4" />
          <path d="M8.5 13h7" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
};
