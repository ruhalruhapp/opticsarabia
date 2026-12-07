export type VisualStyle =
  | 'wayfarer'
  | 'aviator'
  | 'cat_eye'
  | 'round'
  | 'rimless'
  | 'rectangular'
  | 'contact_lenses'
  | 'prescription_lenses'
  | 'care';

export type EyewearFallbackShape =
  | 'wayfarer'
  | 'aviator'
  | 'cat_eye'
  | 'round'
  | 'rimless'
  | 'rectangular'
  | 'contact_lenses';

export interface ProductImageSpec {
  key: string;
  src: string;
  altEn: string;
  altAr: string;
  visualStyle: VisualStyle;
  fallbackShape: EyewearFallbackShape;
}

export interface CategoryShowcaseSpec {
  key: string;
  src: string;
  altEn: string;
  altAr: string;
  eyebrowEn: string;
  eyebrowAr: string;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
}

export const GENERATED_PRODUCT_IMAGES = {
  product_wayfarer_acetate: '/src/assets/images/product_wayfarer_acetate_1796662580784.jpg',
  product_aviator_polarized: '/src/assets/images/product_aviator_polarized_1796662580510.jpg',
  product_rimless_titanium: '/src/assets/images/product_rimless_titanium_1796662579366.jpg',
  product_cateye_blueblock: '/src/assets/images/product_cateye_blueblock_1796662580770.jpg',
  product_contact_lenses_pack: '/src/assets/images/product_contact_lenses_pack_1796662581672.jpg',
  product_titanium_round: '/src/assets/images/product_titanium_round_1796152062362.jpg',
  product_rectangular_frame: '/src/assets/images/product_rectangular_frame_1796152063252.jpg',
  product_cateye_acetate: '/src/assets/images/product_cateye_acetate_1796152062650.jpg',
  product_aviator_sun: '/src/assets/images/product_aviator_sun_1796152062996.jpg',
} as const;

export const EDITORIAL_SHOWCASE_IMAGES = {
  showcase_optical_frames: '/src/assets/images/optijordan_map_eyewear_1796158620229.jpg',
  showcase_sunglasses: '/src/assets/images/audience_shopper_frames_1796157290566.jpg',
  showcase_precision_lenses: '/src/assets/images/audience_optician_clinic_1796157291348.jpg',
  hero_futuristic_optics: '/src/assets/images/hero_optical_atelier_1796152062555.jpg',
} as const;

const VISUAL_STYLE_SPECS: Record<VisualStyle, ProductImageSpec> = {
  wayfarer: {
    key: 'product_wayfarer_acetate',
    src: GENERATED_PRODUCT_IMAGES.product_wayfarer_acetate,
    altEn: 'Dark tortoise Italian acetate wayfarer optical frame on travertine stone',
    altAr: 'نظارة وايفرر طبية من الأسيتات الإيطالي باللون السلحفائي على حجر الترافرتين',
    visualStyle: 'wayfarer',
    fallbackShape: 'wayfarer',
  },
  aviator: {
    key: 'product_aviator_polarized',
    src: GENERATED_PRODUCT_IMAGES.product_aviator_polarized,
    altEn: 'Brushed gold titanium aviator polarized sunglasses with emerald lenses',
    altAr: 'نظارة شمسية أفياتور تيتانيوم ذهبية بعدسات زمردية مستقطبة',
    visualStyle: 'aviator',
    fallbackShape: 'aviator',
  },
  rimless: {
    key: 'product_rimless_titanium',
    src: GENERATED_PRODUCT_IMAGES.product_rimless_titanium,
    altEn: 'Minimalist brushed silver rimless Japanese titanium eyeglasses',
    altAr: 'نظارة طبية يابانية من التيتانيوم بدون إطار خفيفة الوزن',
    visualStyle: 'rimless',
    fallbackShape: 'rimless',
  },
  cat_eye: {
    key: 'product_cateye_blueblock',
    src: GENERATED_PRODUCT_IMAGES.product_cateye_blueblock,
    altEn: 'Sculpted amber tortoise cat-eye optical frame with blue-light filter lenses',
    altAr: 'نظارة عين القطة من الأسيتات العنبري مع عدسات فلتر الضوء الأزرق',
    visualStyle: 'cat_eye',
    fallbackShape: 'cat_eye',
  },
  round: {
    key: 'product_titanium_round',
    src: GENERATED_PRODUCT_IMAGES.product_titanium_round,
    altEn: 'Brushed gold beta-titanium round optical frame',
    altAr: 'إطار دائري من التيتانيوم الياباني باللون الذهبي المطفي',
    visualStyle: 'round',
    fallbackShape: 'round',
  },
  rectangular: {
    key: 'product_rectangular_frame',
    src: GENERATED_PRODUCT_IMAGES.product_rectangular_frame,
    altEn: 'Architectural matte obsidian rectangular optical eyeglasses',
    altAr: 'نظارة طبية مستطيلة باللون الأسود المطفي بتصميم معماري',
    visualStyle: 'rectangular',
    fallbackShape: 'rectangular',
  },
  contact_lenses: {
    key: 'product_contact_lenses_pack',
    src: GENERATED_PRODUCT_IMAGES.product_contact_lenses_pack,
    altEn: 'Daily silicone-hydrogel contact lens blister packs and travel lens case',
    altAr: 'عبوة عدسات لاصقة يومية مرطبة مع حافظة طبية',
    visualStyle: 'contact_lenses',
    fallbackShape: 'contact_lenses',
  },
  prescription_lenses: {
    key: 'product_rimless_titanium',
    src: GENERATED_PRODUCT_IMAGES.product_rimless_titanium,
    altEn: 'Precision high-index anti-reflective prescription optical lenses',
    altAr: 'عدسات طبية عالية النحافة مضادة للانعكاس',
    visualStyle: 'prescription_lenses',
    fallbackShape: 'rimless',
  },
  care: {
    key: 'product_contact_lenses_pack',
    src: GENERATED_PRODUCT_IMAGES.product_contact_lenses_pack,
    altEn: 'Optical care kit and sterile travel lens case',
    altAr: 'طقم العناية بالعدسات والإطارات الطبية',
    visualStyle: 'care',
    fallbackShape: 'contact_lenses',
  },
};

const CATEGORY_SHOWCASE_SPECS: Record<string, CategoryShowcaseSpec> = {
  eyeglasses: {
    key: 'showcase_optical_frames',
    src: EDITORIAL_SHOWCASE_IMAGES.showcase_optical_frames,
    altEn: 'Handcrafted Italian acetate and Japanese titanium optical frames',
    altAr: 'إطارات طبية مصنوعة يدوياً من الأسيتات الإيطالي والتيتانيوم الياباني',
    eyebrowEn: 'Optical Atelier',
    eyebrowAr: 'أتيليه البصريات',
    titleEn: 'Rx-Ready Optical Frames',
    titleAr: 'إطارات طبية جاهزة لقياسك',
    subtitleEn: 'Paired with custom Zeiss 1.67 & blue-light glazing across Amman, Irbid, and Aqaba.',
    subtitleAr: 'مع تركيب عدسات زايس المضغوطة وحماية الضوء الأزرق في عمّان وإربد والعقبة.',
  },
  sunglasses: {
    key: 'showcase_sunglasses',
    src: EDITORIAL_SHOWCASE_IMAGES.showcase_sunglasses,
    altEn: 'UV400 polarized coastal and urban sunglasses collection in Jordan',
    altAr: 'تشكيلة نظارات شمسية مستقطبة بحماية UV400 في الأردن',
    eyebrowEn: 'Sun & Polarized',
    eyebrowAr: 'الشمسية والمستقطبة',
    titleEn: 'Polarized UV400 Collection',
    titleAr: 'تشكيلة العدسات المستقطبة',
    subtitleEn: 'Mineral-glass sun lenses engineered for clear driving and Red Sea glare control.',
    subtitleAr: 'عدسات شمسية تقلل الوهج وتحمي العينين في أجواء الأردن المشمسة.',
  },
  'contact-lenses': {
    key: 'showcase_precision_lenses',
    src: EDITORIAL_SHOWCASE_IMAGES.showcase_precision_lenses,
    altEn: 'Optician fitting daily hydrogel and cosmetic contact lenses',
    altAr: 'أخصائي بصريات يجهّز العدسات اللاصقة اليومية والتجميلية',
    eyebrowEn: 'Hydrogel & Color',
    eyebrowAr: 'اللاصقة والترطيب',
    titleEn: 'Breathable Contact Lenses',
    titleAr: 'عدسات لاصقة مريحة طوال اليوم',
    subtitleEn: 'Daily Acuvue HydraLuxe & monthly cosmetic tones stocked by verified Jordan clinics.',
    subtitleAr: 'عدسات يومية وتجميلية متوفرة لدى العيادات المعتمدة في الأردن.',
  },
  'prescription-lenses': {
    key: 'showcase_precision_lenses',
    src: EDITORIAL_SHOWCASE_IMAGES.showcase_precision_lenses,
    altEn: 'German digital progressive and anti-reflective prescription lens dispensing',
    altAr: 'تجهيز العدسات الطبية المتدرجة والمضادة للانعكاس',
    eyebrowEn: 'Precision Glazing',
    eyebrowAr: 'مختبر العدسات',
    titleEn: 'Digital Progressive Labs',
    titleAr: 'عدسات متدرجة دقيقة',
    subtitleEn: 'Order verified OD/OS lenses with PDPL-protected prescription storage.',
    subtitleAr: 'اطلب عدسات طبية مخصصة مع حفظ آمن لبيانات وصفتك الطبية.',
  },
  accessories: {
    key: 'showcase_optical_frames',
    src: EDITORIAL_SHOWCASE_IMAGES.showcase_optical_frames,
    altEn: 'Optical lens care sprays, travel shells, and cleaning cloths',
    altAr: 'مستلزمات العناية بالعدسات وحافظات النظارات',
    eyebrowEn: 'Optical Care',
    eyebrowAr: 'العناية بالنظارات',
    titleEn: 'AR-Safe Care Essentials',
    titleAr: 'مستلزمات العناية بالعدسات',
    subtitleEn: 'Alcohol-free sprays, microfiber cloths, and hard travel shells.',
    subtitleAr: 'بخاخات آمنة على الطلاء المضاد للانعكاس وحافظات صلبة للسفر.',
  },
  brands: {
    key: 'hero_futuristic_optics',
    src: EDITORIAL_SHOWCASE_IMAGES.hero_futuristic_optics,
    altEn: 'Curated international optical houses and Amman ateliers',
    altAr: 'نخبة الماركات العالمية وأتيليهات البصريات في عمّان',
    eyebrowEn: 'Authorized Houses',
    eyebrowAr: 'علامات معتمدة',
    titleEn: 'Curated Global & Local Brands',
    titleAr: 'ماركات عالمية ومحلية موثوقة',
    subtitleEn: 'Authentic eyewear backed by Jordanian Syndicate-licensed optical dispensaries.',
    subtitleAr: 'نظارات أصلية مضمونة من محلات بصريات مرخصة في الأردن.',
  },
  shops: {
    key: 'showcase_precision_lenses',
    src: EDITORIAL_SHOWCASE_IMAGES.showcase_precision_lenses,
    altEn: 'Licensed Jordanian optometry clinics and retail optical shops',
    altAr: 'محلات وعيادات البصريات المعتمدة في الأردن',
    eyebrowEn: 'Jordan Network',
    eyebrowAr: 'شبكة الأردن',
    titleEn: 'Verified Opticians Near You',
    titleAr: 'محلات بصريات موثقة بالقرب منك',
    subtitleEn: 'Explore Abdoun, Mecca Street, Irbid, and Aqaba storefronts with direct CliQ & COD.',
    subtitleAr: 'تصفح متاجر عبدون وشارع مكة وإربد والعقبة مع دفع مباشر عبر CliQ أو عند الاستلام.',
  },
};

function normalizeVisualStyle(raw?: string): VisualStyle | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase().replace(/-/g, '_');
  if (s === 'wayfarer') return 'wayfarer';
  if (s === 'aviator') return 'aviator';
  if (s === 'cat_eye' || s === 'cateye') return 'cat_eye';
  if (s === 'round') return 'round';
  if (s === 'rimless' || s === 'semi_rimless') return 'rimless';
  if (s === 'rectangular' || s === 'square') return 'rectangular';
  if (s === 'contact_lens' || s === 'contact_lenses') return 'contact_lenses';
  if (s === 'prescription_lenses' || s === 'lens') return 'prescription_lenses';
  if (s === 'care' || s === 'accessory' || s === 'accessories') return 'care';
  return null;
}

export function getProductImageSpec(input: {
  visualStyle?: string;
  categorySlug?: string;
  categoryId?: string;
  frameShape?: string;
  rimType?: string;
  productType?: string;
  imageUrl?: string;
}): ProductImageSpec {
  const fromStyle = normalizeVisualStyle(input.visualStyle);
  const fromRim = input.rimType === 'rimless' ? 'rimless' : null;
  const fromShape = normalizeVisualStyle(input.frameShape);
  const fromType = normalizeVisualStyle(input.productType);

  let fromCategory: VisualStyle | null = null;
  const cat = (input.categorySlug || input.categoryId || '').toLowerCase();
  if (cat.includes('contact')) fromCategory = 'contact_lenses';
  else if (cat.includes('prescription') || cat.includes('lens')) fromCategory = 'prescription_lenses';
  else if (cat.includes('sun')) fromCategory = 'aviator';
  else if (cat.includes('accessor') || cat.includes('care')) fromCategory = 'care';
  else if (cat.includes('eye')) fromCategory = 'wayfarer';

  const resolvedStyle: VisualStyle =
    fromStyle || fromRim || fromShape || fromType || fromCategory || 'wayfarer';
  const baseSpec = VISUAL_STYLE_SPECS[resolvedStyle];

  if (input.imageUrl && input.imageUrl.trim().length > 0 && !input.visualStyle) {
    return {
      ...baseSpec,
      src: input.imageUrl,
    };
  }

  return baseSpec;
}

export function getCategoryShowcaseImage(categorySlugOrSection?: string): CategoryShowcaseSpec {
  const key = (categorySlugOrSection || 'eyeglasses').toLowerCase().trim();
  if (CATEGORY_SHOWCASE_SPECS[key]) {
    return CATEGORY_SHOWCASE_SPECS[key];
  }
  if (key.includes('contact')) return CATEGORY_SHOWCASE_SPECS['contact-lenses'];
  if (key.includes('prescription') || key.includes('lens')) {
    return CATEGORY_SHOWCASE_SPECS['prescription-lenses'];
  }
  if (key.includes('sun')) return CATEGORY_SHOWCASE_SPECS.sunglasses;
  if (key.includes('accessor') || key.includes('care')) return CATEGORY_SHOWCASE_SPECS.accessories;
  if (key.includes('brand')) return CATEGORY_SHOWCASE_SPECS.brands;
  if (key.includes('shop')) return CATEGORY_SHOWCASE_SPECS.shops;
  return CATEGORY_SHOWCASE_SPECS.eyeglasses;
}
