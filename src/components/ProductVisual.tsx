import { useState } from 'react';
import {
  EyewearFallbackShape,
  getProductImageSpec,
} from '../shared/productImages.ts';
import { Language } from '../types/optics.ts';

interface ProductVisualProps {
  src?: string;
  alt: string;
  subtitle?: string;
  className?: string;
  aspectClass?: string;
  visualStyle?: string;
  categorySlug?: string;
  frameShape?: string;
  rimType?: string;
  productType?: string;
  lang?: Language;
}

function EyewearSilhouette({ shape }: { shape: EyewearFallbackShape }) {
  if (shape === 'contact_lenses') {
    return (
      <svg viewBox="0 0 96 44" className="w-20 h-10 text-[#102B55]" fill="none" aria-hidden="true">
        <circle cx="30" cy="22" r="13" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="30" cy="22" r="7" stroke="#ED4968" strokeWidth="1.4" strokeDasharray="3 2" />
        <circle cx="66" cy="22" r="13" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="66" cy="22" r="7" stroke="#ED4968" strokeWidth="1.4" strokeDasharray="3 2" />
      </svg>
    );
  }
  if (shape === 'aviator') {
    return (
      <svg viewBox="0 0 96 44" className="w-20 h-10 text-[#102B55]" fill="none" aria-hidden="true">
        <path d="M12 12H84" stroke="#ED4968" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M12 16C12 12 20 11 28 12C37 13 43 16 42 25C41 33 31 37 22 35C14 33 12 25 12 16Z" stroke="currentColor" strokeWidth="2" />
        <path d="M84 16C84 12 76 11 68 12C59 13 53 16 54 25C55 33 65 37 74 35C82 33 84 25 84 16Z" stroke="currentColor" strokeWidth="2" />
        <path d="M42 18C45 16.5 51 16.5 54 18" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }
  if (shape === 'cat_eye') {
    return (
      <svg viewBox="0 0 96 44" className="w-20 h-10 text-[#102B55]" fill="none" aria-hidden="true">
        <path d="M9 12C17 11 35 12 42 18C42 28 34 34 24 33C15 32 10 23 9 12Z" stroke="currentColor" strokeWidth="2" />
        <path d="M87 12C79 11 61 12 54 18C54 28 62 34 72 33C81 32 86 23 87 12Z" stroke="currentColor" strokeWidth="2" />
        <path d="M42 19C45 17 51 17 54 19" stroke="#ED4968" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (shape === 'round') {
    return (
      <svg viewBox="0 0 96 44" className="w-20 h-10 text-[#102B55]" fill="none" aria-hidden="true">
        <circle cx="27" cy="22" r="13" stroke="currentColor" strokeWidth="2" />
        <circle cx="69" cy="22" r="13" stroke="currentColor" strokeWidth="2" />
        <path d="M40 20C44 17 52 17 56 20" stroke="#ED4968" strokeWidth="2" strokeLinecap="round" />
        <path d="M8 19H14M82 19H88" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (shape === 'rimless') {
    return (
      <svg viewBox="0 0 96 44" className="w-20 h-10 text-[#102B55]" fill="none" aria-hidden="true">
        <rect x="13" y="13" width="28" height="19" rx="6" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.4" strokeDasharray="3 2" />
        <rect x="55" y="13" width="28" height="19" rx="6" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.4" strokeDasharray="3 2" />
        <path d="M41 20C44 18 52 18 55 20" stroke="#ED4968" strokeWidth="2" strokeLinecap="round" />
        <path d="M7 19H14M82 19H89" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 96 44" className="w-20 h-10 text-[#102B55]" fill="none" aria-hidden="true">
      <rect x="11" y="12" width="31" height="21" rx="6" stroke="currentColor" strokeWidth="2.1" />
      <rect x="54" y="12" width="31" height="21" rx="6" stroke="currentColor" strokeWidth="2.1" />
      <path d="M42 18C45 16.5 51 16.5 54 18" stroke="#ED4968" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function EyewearVisual({
  src,
  alt,
  subtitle,
  className = '',
  aspectClass = 'aspect-[4/3]',
  visualStyle,
  categorySlug,
  frameShape,
  rimType,
  productType,
  lang = 'en',
}: ProductVisualProps) {
  const [failed, setFailed] = useState(false);

  const spec = getProductImageSpec({
    visualStyle,
    categorySlug,
    frameShape,
    rimType,
    productType,
    imageUrl: src,
  });

  const resolvedSrc = src || spec.src;
  const resolvedAlt = alt || (lang === 'ar' ? spec.altAr : spec.altEn);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`${aspectClass} w-full bg-[#FBF7F5] border-b border-zinc-100 flex flex-col items-center justify-center p-5 text-center select-none ${className}`}
      >
        <div className="mb-2.5 flex items-center justify-center">
          <EyewearSilhouette shape={spec.fallbackShape} />
        </div>
        <p className="text-xs font-medium text-[#102B55] max-w-[200px] truncate">{resolvedAlt}</p>
        {subtitle && (
          <p className="text-[11px] font-mono text-zinc-500 mt-1 tabular-nums">{subtitle}</p>
        )}
      </div>
    );
  }

  return (
    <div className={`${aspectClass} w-full overflow-hidden bg-[#F7F3F0] ${className}`}>
      <img
        src={resolvedSrc}
        alt={resolvedAlt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}

export function ProductVisual(props: ProductVisualProps) {
  return <EyewearVisual {...props} />;
}
