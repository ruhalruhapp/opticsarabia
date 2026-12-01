import { useState } from 'react';
import { Glasses } from 'lucide-react';

interface ProductVisualProps {
  src?: string;
  alt: string;
  subtitle?: string;
  className?: string;
  aspectClass?: string;
}

export function ProductVisual({
  src,
  alt,
  subtitle,
  className = '',
  aspectClass = 'aspect-[4/3]',
}: ProductVisualProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${aspectClass} w-full bg-zinc-50 flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
      >
        <div className="w-14 h-14 rounded-full border border-zinc-200 bg-white flex items-center justify-center mb-3 text-[#0B4A6F]">
          <Glasses className="w-7 h-7 stroke-[1.5]" />
        </div>
        <p className="text-xs font-medium text-zinc-800 max-w-[200px] truncate">{alt}</p>
        {subtitle && (
          <p className="text-[11px] font-mono text-zinc-500 mt-1 tabular-nums">{subtitle}</p>
        )}
      </div>
    );
  }

  return (
    <div className={`${aspectClass} w-full overflow-hidden bg-zinc-50 ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}
