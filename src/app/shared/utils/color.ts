import { references } from './colour-references';
import { deltaE, lab } from './distance';
export { hex, rgb } from './rgb';

const catalogue = Object.entries(references).map(([name,hex]) => {
  const point = lab(hex);
  return {name,point,chroma:Math.hypot(point[1],point[2])};
});

export function colorName(value: string): string {
  const point = lab(value);
  const [light,a,b] = point;
  const chroma = Math.hypot(a,b);
  let closest = '';
  let distance = 10;
  for (const ref of catalogue) {
    if (Math.abs(ref.point[0]-light) > 13) continue;
    if (light < 18 && ref.point[0] > 24) continue;
    if (chroma < 8 && ref.chroma > 12) continue;
    const d = deltaE(point,ref.point);
    if (d < distance) {
      distance = d;
      closest = ref.name;
    }
  }
  if (closest) return closest;

  // For gaps in the catalogue, describe appearance in cylindrical Lab.
  if (light < 18) return chroma < 9 ? 'Near Black' : b > 0 ? 'Warm Charcoal' : 'Cool Charcoal';
  if (chroma < 9) return light > 85 ? 'Pearl Grey' : light < 40 ? 'Dark Grey' : 'Soft Grey';
  const angle = (Math.atan2(b,a)*180/Math.PI+360)%360;
  const hue = angle < 15 ? 'Rose' : angle < 45 ? 'Red' : angle < 80 ?
    (light < 58 ? 'Brown' : 'Orange') : angle < 110 ? (light < 55 ? 'Olive' : 'Yellow') :
    angle < 165 ? 'Green' : angle < 215 ? 'Teal' : angle < 285 ? 'Blue' :
    angle < 335 ? 'Violet' : 'Rose';
  const tone = light < 36 ? 'Dark' : light > 78 ? 'Pale' : chroma < 30 ? 'Muted' : 'Rich';
  return tone + ' ' + hue;
}
