import { rgb } from './color';

type Lab = readonly [number, number, number];

export function lab(value: string): Lab {
  const [r,g,b] = rgb(value).map(byte => {
    const v = byte / 255;
    return v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
  });
  const f = (v: number) => v > (6/29)**3 ? Math.cbrt(v) : v*841/108 + 4/29;
  const x = f((.4124564*r+.3575761*g+.1804375*b)/.95047);
  const y = f(.2126729*r+.7151522*g+.072175*b);
  const z = f((.0193339*r+.119192*g+.9503041*b)/1.08883);
  return [116*y-16, 500*(x-y), 200*(y-z)];
}

// CIEDE2000 with unit parametric factors. Hue angles are in degrees.
export function deltaE([l1,a1,b1]: Lab, [l2,a2,b2]: Lab): number {
  const rad = Math.PI/180;
  const cos = (d: number) => Math.cos(d*rad);
  const weight = (c: number) => Math.sqrt(c**7/(c**7+25**7));
  const scale = 1 + .5*(1-weight((Math.hypot(a1,b1)+Math.hypot(a2,b2))/2));
  const c1 = Math.hypot(a1*scale,b1), c2 = Math.hypot(a2*scale,b2);
  const hue = (a: number,b: number) => (Math.atan2(b,a*scale)/rad+360)%360;
  const h1 = hue(a1,b1), h2 = hue(a2,b2);
  const neutral = c1*c2 === 0;
  let diff = neutral ? 0 : h2-h1;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  const h = neutral ? h1+h2 : (h1+diff/2+360)%360;
  const c = (c1+c2)/2;
  const t = 1-.17*cos(h-30)+.24*cos(2*h)+.32*cos(3*h+6)-.20*cos(4*h-63);
  const offset = ((l1+l2)/2-50)**2;
  const dl = (l2-l1)/(1+.015*offset/Math.sqrt(20+offset));
  const dc = (c2-c1)/(1+.045*c);
  const dh = 2*Math.sqrt(c1*c2)*Math.sin(diff*rad/2)/(1+.015*c*t);
  const rotation = -2*weight(c)*Math.sin(60*rad*Math.exp(-(((h-275)/25)**2)));
  return Math.sqrt(dl*dl+dc*dc+dh*dh+rotation*dc*dh);
}

export function similarity(first: string, second: string): number {
  return 100*Math.exp(-deltaE(lab(first),lab(second))/40);
}
