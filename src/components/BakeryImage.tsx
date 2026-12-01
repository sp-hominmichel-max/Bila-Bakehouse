import { useState } from 'react';
import { Wheat } from 'lucide-react';

interface BakeryImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
  loading?: 'eager' | 'lazy';
}

export function BakeryImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  loading = 'lazy',
}: BakeryImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#EFECE6] text-[#52525B] p-6 text-center ${className}`}
      >
        <Wheat className="w-7 h-7 mb-2 text-[#2D4A3E]" aria-hidden="true" />
        <span className="font-display text-base font-medium text-[#18181B]">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
