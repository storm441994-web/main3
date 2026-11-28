/**
 * Bespoke Institutional SVG Vector Logos for:
 * 1. Egyptian Engineers Syndicate — Beheira Branch (proposed brand mark; see DECISIONS.md DEC-BRAND-01)
 * 2. All 8 Syndicate Committees (Scientific, Youth, Women, Social, Cultural, Healthcare, Contracts, Digital Innovation)
 */

export type CommitteeLogoKey =
  | 'SCIENTIFIC'
  | 'YOUTH'
  | 'WOMEN'
  | 'SOCIAL'
  | 'CULTURAL'
  | 'HEALTHCARE'
  | 'CONTRACTS'
  | 'DIGITAL_INNOVATION';

export const BEHEIRA_SYNDICATE_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-label="شعار مقترح لنقابة المهندسين بالبحيرة">
  <defs>
    <linearGradient id="navyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F2744"/>
      <stop offset="100%" stop-color="#1E3A5F"/>
    </linearGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E5C158"/>
      <stop offset="50%" stop-color="#C59B27"/>
      <stop offset="100%" stop-color="#9A7414"/>
    </linearGradient>
  </defs>
  <!-- Outer 16-tooth engineering gear representing Beheira's 16 administrative regions -->
  <g transform="translate(120,120)">
    <circle r="106" fill="url(#navyGrad)" stroke="url(#goldGrad)" stroke-width="4"/>
    <g fill="url(#goldGrad)">
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(0)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(22.5)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(45)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(67.5)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(90)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(112.5)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(135)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(157.5)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(180)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(202.5)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(225)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(247.5)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(270)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(292.5)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(315)"/>
      <rect x="-6" y="-116" width="12" height="14" rx="2" transform="rotate(337.5)"/>
    </g>
    <!-- Inner Shield Ring -->
    <circle r="92" fill="#0B1E36" stroke="#E5C158" stroke-width="1.5" stroke-dasharray="4 3"/>
    <circle r="84" fill="#FFFFFF"/>
    <!-- Top Gold Banner Arc -->
    <path d="M -64 -26 A 70 70 0 0 1 64 -26 L 54 -10 A 56 56 0 0 0 -54 -10 Z" fill="url(#navyGrad)"/>
    <!-- Engineering Compass & Caliper Emblem -->
    <circle cx="0" cy="-28" r="8" fill="none" stroke="url(#goldGrad)" stroke-width="4"/>
    <line x1="0" y1="-40" x2="0" y2="-36" stroke="url(#goldGrad)" stroke-width="4" stroke-linecap="round"/>
    <path d="M -4 -21 L -34 38 L -24 38 L 0 -10 L 24 38 L 34 38 L 4 -21 Z" fill="url(#navyGrad)"/>
    <!-- T-Square / Precision Beam -->
    <rect x="-46" y="6" width="92" height="8" rx="3" fill="url(#goldGrad)"/>
    <rect x="-28" y="8" width="56" height="4" rx="2" fill="#0F2744"/>
    <!-- Nile Rosetta Delta Waves for Beheira -->
    <path d="M -56 38 Q -28 28 0 38 T 56 38" fill="none" stroke="#1E6B7B" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M -46 49 Q -23 41 0 49 T 46 49" fill="none" stroke="url(#goldGrad)" stroke-width="3" stroke-linecap="round"/>
    <!-- Base Badge Text -->
    <text x="0" y="-16" text-anchor="middle" fill="#F8E7B2" font-family="Cairo, Tahoma, sans-serif" font-size="11" font-weight="700">نقابة المهندسين</text>
    <rect x="-56" y="57" width="112" height="22" rx="11" fill="url(#navyGrad)" stroke="url(#goldGrad)" stroke-width="1.5"/>
    <text x="0" y="72" text-anchor="middle" fill="#FFFFFF" font-family="Cairo, Tahoma, sans-serif" font-size="11" font-weight="700">فرع البحيرة</text>
  </g>
</svg>`;

export const COMMITTEE_LOGOS_SVG: Record<CommitteeLogoKey, { nameAr: string; accent: string; svg: string }> = {
  SCIENTIFIC: {
    nameAr: 'اللجنة العلمية والتدريب',
    accent: '#1E3A5F',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="شعار اللجنة العلمية">
      <rect x="6" y="6" width="108" height="108" rx="24" fill="#0F2744" stroke="#C59B27" stroke-width="3"/>
      <ellipse cx="60" cy="56" rx="34" ry="14" transform="rotate(30 60 56)" fill="none" stroke="#E5C158" stroke-width="2.5"/>
      <ellipse cx="60" cy="56" rx="34" ry="14" transform="rotate(-30 60 56)" fill="none" stroke="#60A5FA" stroke-width="2.5"/>
      <path d="M32 76 Q60 66 60 86 Q60 66 88 76 L88 90 Q60 80 60 96 Q60 80 32 90 Z" fill="#FFFFFF"/>
      <circle cx="60" cy="56" r="6" fill="#E5C158"/>
    </svg>`,
  },
  YOUTH: {
    nameAr: 'لجنة الشباب',
    accent: '#0E7490',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="شعار لجنة الشباب">
      <polygon points="60,6 108,33 108,87 60,114 12,87 12,33" fill="#0F2744" stroke="#C59B27" stroke-width="3"/>
      <path d="M34 78 L60 44 L86 78" fill="none" stroke="#22D3EE" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M44 90 L60 68 L76 90" fill="none" stroke="#E5C158" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="60" cy="30" r="7" fill="#E5C158"/>
    </svg>`,
  },
  WOMEN: {
    nameAr: 'لجنة المرأة والمهندسات',
    accent: '#7C2D5B',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="شعار لجنة المرأة">
      <rect x="6" y="6" width="108" height="108" rx="54" fill="#1E2949" stroke="#C59B27" stroke-width="3"/>
      <path d="M34 84 A28 28 0 0 1 86 84" fill="none" stroke="#F472B6" stroke-width="4" stroke-linecap="round"/>
      <path d="M60 28 L42 66 L78 66 Z" fill="none" stroke="#E5C158" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="60" cy="48" r="6" fill="#FFFFFF"/>
      <path d="M36 92 Q60 80 84 92" fill="none" stroke="#E5C158" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
  },
  SOCIAL: {
    nameAr: 'اللجنة الاجتماعية والرحلات',
    accent: '#0F766E',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="شعار اللجنة الاجتماعية">
      <rect x="6" y="6" width="108" height="108" rx="24" fill="#0F2744" stroke="#2DD4BF" stroke-width="3"/>
      <circle cx="60" cy="40" r="14" fill="#E5C158"/>
      <circle cx="38" cy="54" r="8" fill="#FFFFFF"/>
      <circle cx="82" cy="54" r="8" fill="#FFFFFF"/>
      <path d="M24 88 C28 70, 50 70, 60 84 C70 70, 92 70, 96 88" fill="none" stroke="#2DD4BF" stroke-width="5" stroke-linecap="round"/>
      <path d="M40 94 Q60 76 80 94" fill="none" stroke="#E5C158" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
  },
  CULTURAL: {
    nameAr: 'اللجنة الثقافية والإعلامية',
    accent: '#9A6B16',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="شعار اللجنة الثقافية">
      <rect x="6" y="6" width="108" height="108" rx="24" fill="#0F2744" stroke="#C59B27" stroke-width="3"/>
      <path d="M60 22 L76 54 L66 78 L54 78 L44 54 Z" fill="#E5C158"/>
      <line x1="60" y1="22" x2="60" y2="54" stroke="#0F2744" stroke-width="2.5"/>
      <circle cx="60" cy="56" r="4" fill="#0F2744"/>
      <path d="M28 84 Q60 76 92 84 L92 94 Q60 86 28 94 Z" fill="#FFFFFF"/>
    </svg>`,
  },
  HEALTHCARE: {
    nameAr: 'لجنة الرعاية الصحية',
    accent: '#047857',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="شعار لجنة الرعاية الصحية">
      <path d="M60 10 L102 26 V60 C102 86 80 102 60 112 C40 102 18 86 18 60 V26 Z" fill="#0F2744" stroke="#10B981" stroke-width="3.5"/>
      <rect x="53" y="34" width="14" height="44" rx="3" fill="#FFFFFF"/>
      <rect x="38" y="49" width="44" height="14" rx="3" fill="#FFFFFF"/>
      <path d="M26 78 H44 L51 64 L59 88 L67 72 L74 78 H94" fill="none" stroke="#E5C158" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
  },
  CONTRACTS: {
    nameAr: 'لجنة التعاقدات والمزايا',
    accent: '#B45309',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="شعار لجنة التعاقدات والمزايا">
      <rect x="6" y="6" width="108" height="108" rx="24" fill="#0F2744" stroke="#E5C158" stroke-width="3"/>
      <rect x="30" y="24" width="46" height="62" rx="6" fill="#FFFFFF"/>
      <line x1="38" y1="40" x2="68" y2="40" stroke="#0F2744" stroke-width="4" stroke-linecap="round"/>
      <line x1="38" y1="52" x2="64" y2="52" stroke="#94A3B8" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="38" y1="64" x2="56" y2="64" stroke="#94A3B8" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="80" cy="76" r="18" fill="#C59B27" stroke="#0F2744" stroke-width="3"/>
      <path d="M72 76 L78 82 L89 70" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
  },
  DIGITAL_INNOVATION: {
    nameAr: 'لجنة التحول الرقمي والابتكار',
    accent: '#1D4ED8',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="شعار لجنة التحول الرقمي">
      <rect x="6" y="6" width="108" height="108" rx="24" fill="#0F2744" stroke="#38BDF8" stroke-width="3"/>
      <circle cx="60" cy="60" r="16" fill="none" stroke="#E5C158" stroke-width="4"/>
      <circle cx="60" cy="60" r="6" fill="#38BDF8"/>
      <line x1="60" y1="22" x2="60" y2="44" stroke="#38BDF8" stroke-width="3"/>
      <line x1="60" y1="76" x2="60" y2="98" stroke="#38BDF8" stroke-width="3"/>
      <line x1="22" y1="60" x2="44" y2="60" stroke="#38BDF8" stroke-width="3"/>
      <line x1="76" y1="60" x2="98" y2="60" stroke="#38BDF8" stroke-width="3"/>
      <circle cx="60" cy="22" r="5" fill="#E5C158"/>
      <circle cx="60" cy="98" r="5" fill="#E5C158"/>
      <circle cx="22" cy="60" r="5" fill="#E5C158"/>
      <circle cx="98" cy="60" r="5" fill="#E5C158"/>
    </svg>`,
  },
};
