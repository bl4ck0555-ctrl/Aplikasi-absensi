import React, { useEffect, useState } from 'react';
import { School } from 'lucide-react';

interface SchoolLogoProps {
  logoUrl?: string;
  schoolName?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SchoolLogoProps['size']>, string> = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-10 h-10 rounded-xl',
  lg: 'w-14 h-14 rounded-xl',
  xl: 'w-20 h-20 rounded-2xl',
};

const ICON_SIZES: Record<NonNullable<SchoolLogoProps['size']>, string> = {
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-7 h-7',
  xl: 'w-10 h-10',
};

export const SchoolLogo: React.FC<SchoolLogoProps> = ({
  logoUrl,
  schoolName = 'Logo Sekolah',
  size = 'md',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  const trimmed = (logoUrl || '').trim();

  if (trimmed && !imgError) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0 ${className}`}
      >
        <img
          src={trimmed}
          alt={schoolName}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-contain p-1"
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} bg-theme-soft border border-theme-soft text-theme-soft flex items-center justify-center shrink-0 ${className}`}
      aria-label={schoolName}
    >
      <School className={ICON_SIZES[size]} />
    </div>
  );
};
