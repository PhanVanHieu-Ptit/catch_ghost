import type { Locale } from '@da-hanh/shared';
const labels = {
  vi: { shape: 'Hình dạng', cadence: 'Nhịp', residue: 'Dấu vết' },
  en: { shape: 'Shape', cadence: 'Cadence', residue: 'Trace' },
};
const clues: Record<string, { vi: readonly string[]; en: readonly string[] }> = {
  'ma-chuong': {
    vi: ['Vòng rỗng', 'Tiếng chuông rỗng', 'Vệt đồng hình vòng'],
    en: ['Hollow rings', 'Hollow chimes', 'Circular copper traces'],
  },
  'ke-trong-guong': {
    vi: ['Ảnh vọng có viền kép', 'Nhịp đáp trễ', 'Viền gương tách đôi'],
    en: ['Double edged echo', 'Delayed response', 'Split mirror edges'],
  },
  'ma-gia-vat': {
    vi: ['Vỏ cổ vật', 'Nhịp gõ rỗng', 'Đường ráp ngược'],
    en: ['Relic shell', 'Hollow taps', 'Reversed seams'],
  },
  'den-lac': {
    vi: ['Quầng sáng đứt', 'Nhịp kéo dài', 'Nguồn sáng phụ'],
    en: ['Broken halo', 'Long pulses', 'Secondary light'],
  },
  'bong-suong': {
    vi: ['Sương xếp tầng', 'Nhịp nhỏ dần', 'Sương dồn lớp'],
    en: ['Layered mist', 'Fading pulses', 'Gathered mist'],
  },
  'ke-dao-gio': {
    vi: ['Vạch đồng hồ ngược', 'Tiếng gõ đôi', 'Kim quay ngược'],
    en: ['Reversed clock marks', 'Paired knocks', 'Reversed hands'],
  },
};
export function evidenceText(
  locale: Locale,
  type: 'shape' | 'cadence' | 'residue',
  code: string,
): string {
  const species = code.split('.')[1] ?? '';
  const index = { shape: 0, cadence: 1, residue: 2 }[type];
  return `${labels[locale][type]} · ${clues[species]?.[locale][index] ?? (locale === 'vi' ? 'Chưa rõ' : 'Unknown')}`;
}
