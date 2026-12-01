import {
  EyePrescriptionSide,
  EyePowerSelection,
  Language,
  Product,
} from '../types/optics.ts';

export const SPHERE_OPTIONS: string[] = (() => {
  const opts: string[] = [];
  for (let v = 6.0; v >= 0.25; v -= 0.25) {
    opts.push(`+${v.toFixed(2)}`);
  }
  opts.push('0.00');
  for (let v = -0.25; v >= -10.0; v -= 0.25) {
    opts.push(v.toFixed(2));
  }
  return opts;
})();

export const CYLINDER_OPTIONS: string[] = (() => {
  const opts: string[] = ['0.00'];
  for (let v = -0.25; v >= -4.0; v -= 0.25) {
    opts.push(v.toFixed(2));
  }
  return opts;
})();

export const ADD_OPTIONS: string[] = [
  '+0.75',
  '+1.00',
  '+1.25',
  '+1.50',
  '+1.75',
  '+2.00',
  '+2.25',
  '+2.50',
  '+2.75',
  '+3.00',
  '+3.25',
  '+3.50',
];

export const AXIS_OPTIONS: number[] = Array.from({ length: 36 }, (_, i) => (i + 1) * 5);

export const PD_OPTIONS: number[] = Array.from({ length: 21 }, (_, i) => 54 + i);

export type EffectiveEyePowerMode = 'none' | 'plano' | 'power' | 'plano_or_power';

export function isProductColoredContactLens(product: Pick<Product, 'categoryId' | 'attributes'>): boolean {
  return product.categoryId === 'cat_contact_lenses' && Boolean(product.attributes?.is_colored_lens);
}

export function getProductEyePowerMode(
  product: Pick<Product, 'categoryId' | 'attributes'>
): EffectiveEyePowerMode {
  if (product.categoryId === 'cat_accessories') return 'none';
  if (isProductColoredContactLens(product)) return 'none';

  const explicit = product.attributes?.eye_power_mode;
  if (explicit === 'none' || explicit === 'plano' || explicit === 'power' || explicit === 'plano_or_power') {
    return explicit;
  }

  if (product.categoryId === 'cat_prescription_lenses') return 'power';
  if (product.categoryId === 'cat_contact_lenses') return 'plano_or_power';
  if (product.categoryId === 'cat_eyeglasses') {
    return product.attributes?.lens_type === 'non_prescription' ? 'plano' : 'plano_or_power';
  }
  if (product.categoryId === 'cat_sunglasses') {
    return product.attributes?.lens_type === 'non_prescription' || product.attributes?.lens_type === 'polarized_sun'
      ? 'plano'
      : 'plano_or_power';
  }
  return 'none';
}

export function isEyePowerApplicable(product: Pick<Product, 'categoryId' | 'attributes'>): boolean {
  const mode = getProductEyePowerMode(product);
  return mode === 'power' || mode === 'plano_or_power';
}

export function formatProductEyePowerLabel(
  product: Pick<Product, 'categoryId' | 'attributes'>,
  lang: Language
): string | null {
  const mode = getProductEyePowerMode(product);
  if (mode === 'none') return null;
  if (mode === 'plano') {
    return lang === 'ar' ? 'بلانو (بدون درجة · 0.00)' : 'Plano (No Power · 0.00)';
  }
  const minSph = product.attributes?.sphere_min ?? '-10.00';
  const maxSph = product.attributes?.sphere_max ?? '+6.00';
  if (mode === 'power') {
    return lang === 'ar'
      ? `درجة نظر يمين/يسار (${minSph} إلى ${maxSph})`
      : `Rx Power OD/OS (${minSph} to ${maxSph})`;
  }
  return lang === 'ar'
    ? `بلانو أو درجة نظر يمين/يسار (${minSph} إلى ${maxSph})`
    : `Plano or Power · OD/OS (${minSph} to ${maxSph})`;
}

export function formatSideSummary(label: 'OD' | 'OS', side?: EyePrescriptionSide): string {
  if (!side) return '';
  const parts = [`${label}: SPH ${side.sphere}`];
  if (side.cylinder && side.cylinder !== '0.00') {
    parts.push(`CYL ${side.cylinder}`);
    if (side.axis) parts.push(`AX ${side.axis}°`);
  }
  if (side.add) {
    parts.push(`ADD ${side.add}`);
  }
  return parts.join(' ');
}

export function formatEyePowerSelectionSummary(
  selection: EyePowerSelection | undefined,
  lang: Language
): string | null {
  if (!selection) return null;
  if (selection.mode === 'plano') {
    return lang === 'ar' ? 'الدرجة: بلانو (بدون درجة طبية 0.00)' : 'Rx: Plano (No Power · 0.00)';
  }
  const od = formatSideSummary('OD', selection.rightEye);
  const os = formatSideSummary('OS', selection.leftEye);
  const pd = selection.pdMm ? ` · PD ${selection.pdMm}mm` : '';
  return `${od} | ${os}${pd}`;
}
