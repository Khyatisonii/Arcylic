import { inject, Injectable } from '@angular/core';
import { palette, Recipe } from '../../../core/models/paint.model';
import { Target } from '../../../core/models/game.model';
import { colorName } from '../../../shared/utils/color';
import { deltaE, lab } from '../../../shared/utils/distance';
import { GameEngine } from './game-engine.service';

const colours = palette.filter(p => p !== 'White' && p !== 'Black');
const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random()*items.length)];
const units = (min:number,max:number) => min + Math.floor(Math.random()*(max-min+1));

@Injectable({ providedIn: 'root' })
export class TargetGenerator {
  private engine = inject(GameEngine);
  private recent: ReturnType<typeof lab>[] = [];

  private recipe(style: number): Recipe {
    const first = pick(colours);
    const second = pick(colours.filter(p => p !== first));
    const third = pick(colours.filter(p => p !== first && p !== second));
    switch (style) {
      case 0: // A trace of another pigment keeps strong colours in reach.
        return {[first]:units(8,64),[second]:units(1,3)};
      case 1: // Tints need high white ratios in the absorption model.
        return {[first]:units(1,4),White:units(8,128)};
      case 2:
        return {[first]:units(2,8),[second]:units(1,3),White:units(4,64)};
      case 3:
        return {[first]:units(4,32),[second]:units(1,5),Black:units(1,4)};
      case 4:
        return {[first]:units(2,12),[second]:units(1,7),[third]:1};
      default:
        return {[first]:units(1,12),[second]:units(1,8)};
    }
  }

  generate(): Target {
    // Explore all recipe families. Stop early on a good match and bound retries
    // even if the random source always returns the same number.
    const start = Math.floor(Math.random()*6);
    let bestDistance = -1;
    let chosen!: {recipe: Recipe; hex: string; point: ReturnType<typeof lab>};
    for (let i=0;i<48;i++) {
      const recipe = this.recipe((start+i)%6);
      const hex = this.engine.mix(recipe)!;
      const point = lab(hex);
      const separation = Math.min(Infinity,...this.recent.map((past,index) =>
        deltaE(point,past)/(index === 0 ? 20 : 10)));
      if (separation > bestDistance) {
        chosen = {recipe,hex,point};
        bestDistance = separation;
      }
      if (separation >= 1) break;
    }
    this.recent = [chosen.point,...this.recent.slice(0,7)];
    return {recipe:chosen.recipe,hex:chosen.hex,name:colorName(chosen.hex)};
  }
}
