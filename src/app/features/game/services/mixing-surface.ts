export interface Point { x: number; y: number }

// The canvas content box is the well. Fractions keep the ends elliptical
// and the same normalized points valid at every aspect ratio and pixel ratio.
const rx = .32;
const ry = .5;
export const wellRadius = `${rx*100}% / ${ry*100}%`;

export function insideWell({x,y}: Point): boolean {
  const dx = Math.max(0, Math.abs(x-.5) - (.5-rx));
  const dy = Math.max(0, Math.abs(y-.5) - (.5-ry));
  return (dx/rx)**2 + (dy/ry)**2 <= 1 + Number.EPSILON;
}

export function wellPath(width: number, height: number): Path2D {
  const path = new Path2D();
  path.roundRect(0,0,width,height,{x:width*rx, y:height*ry});
  return path;
}
