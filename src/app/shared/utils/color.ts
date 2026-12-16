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

export function colorName(value: string): string {
  const [r,g,b] = rgb(value);
  const high = Math.max(r,g,b), low = Math.min(r,g,b);
  const light = (high + low) / 510;
  const range = high - low;
  if (range < 12) return light < .12 ? 'Black' : light > .93 ? 'White' : light < .4 ? 'Charcoal' : 'Grey';
  const sector = high === r ? (g-b)/range : high === g ? 2+(b-r)/range : 4+(r-g)/range;
  const hue = Math.round(sector*2 + 12) % 12;
  const names = ['Red','Orange','Yellow','Lime','Green','Mint','Teal','Azure','Blue','Violet','Purple','Rose'];
  return (light < .32 ? 'Deep ' : light > .7 ? 'Pale ' : '') + names[hue];
}
