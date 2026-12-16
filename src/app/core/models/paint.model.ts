export const paints = {
  Red: '#E53935', Yellow: '#FFDA24', Blue: '#2462DE', Orange: '#FF8024',
  Green: '#23AC61', Purple: '#873BCC', White: '#FFFFFF', Black: '#141414'
} as const;
export type Paint = keyof typeof paints;
export const palette = Object.keys(paints) as Paint[];
export type Recipe = Readonly<Partial<Record<Paint, number>>>;
export type RGB = readonly [number, number, number];
