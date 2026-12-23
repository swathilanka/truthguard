import React from 'react';

interface LogoProps {
  className?: string;
  heightClass?: string;
}

export const Logo: React.FC<LogoProps> = ({ className = '', heightClass = 'h-7' }) => {
  return (
    <img
      src="/assets/aistudio/TRUTHGUARD_Metallic_Wordmark_66b42d49.png"
      alt="TRUTHGUARD"
      referrerPolicy="no-referrer"
      className={`${heightClass} w-auto object-contain mix-blend-lighten select-none ${className}`}
      draggable={false}
    />
  );
};
