import { RGB } from '../../core/models/paint.model';

export function rgb(hex: string): RGB {
  if (!/^#[a-f0-9]{6}$/i.test(hex)) throw new RangeError('Expected #RRGGBB');
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

export function hex(channels: RGB): string {
  if (channels.length !== 3 || !channels.every(c => Number.isInteger(c) && c >= 0 && c <= 255))
    throw new RangeError('Invalid RGB');
  return '#' + channels.map(c => c.toString(16).padStart(2, '0')).join('').toUpperCase();
}
