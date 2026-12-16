import { Injectable } from '@angular/core';
import { Paint, paints, palette, Recipe } from '../../../core/models/paint.model';
import { Target } from '../../../core/models/game.model';
import { Score } from '../../../core/models/score.model';
import { hex, rgb } from '../../../shared/utils/color';
import { similarity } from '../../../shared/utils/distance';

// Equal scattering, three effective reflectance bands. Cache K/S per pigment.
const coefficients = palette.map(p => rgb(paints[p]).map(channel => {
  const r = channel / 255;
  return (1-r)**2 / (2*r);
}));

function total(recipe: Recipe): number {
  let sum = 0;
  for (const [key, amount] of Object.entries(recipe)) {
    if (!palette.includes(key as Paint) || amount < 0 || !Number.isFinite(amount))
      throw new RangeError('Invalid paint or quantity');
    sum += amount;
  }
  if (!Number.isFinite(sum)) throw new RangeError('Quantity overflow');
  return sum;
}

@Injectable({ providedIn: 'root' })
export class GameEngine {
  add(recipe: Recipe, paint: Paint, amount = 1): Recipe {
    total(recipe);
    total({ [paint]: amount });
    const next = { ...recipe, [paint]: (recipe[paint] ?? 0) + amount };
    total(next);
    return next;
  }

  halve(recipe: Recipe): Recipe {
    total(recipe);
    return Object.fromEntries(Object.entries(recipe).map(([p,q]) => [p,q/2]));
  }

  mix(recipe: Recipe): string | null {
    const sum = total(recipe);
    if (!sum) return null;
    const band = (i: number) => {
      const k = palette.reduce((acc,p,j) => acc + ((recipe[p] ?? 0)/sum)*coefficients[j][i], 0);
      return Math.round(255 / (1+k+Math.sqrt(k*k+2*k)));
    };
    return hex([band(0), band(1), band(2)]);
  }

  score(recipe: Recipe, target: Target): Score {
    const mixture = this.mix(recipe);
    return { mixture, percentage: mixture ? similarity(mixture, target.hex) : 0 };
  }
}
