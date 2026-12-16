import { inject, Injectable } from '@angular/core';
import { palette, Recipe } from '../../../core/models/paint.model';
import { Target } from '../../../core/models/game.model';
import { colorName } from '../../../shared/utils/color';
import { GameEngine } from './game-engine.service';

@Injectable({ providedIn: 'root' })
export class TargetGenerator {
  private engine = inject(GameEngine);

  generate(): Target {
    const pool = [...palette];
    let recipe: Recipe = {};
    const count = 2 + Math.floor(Math.random()*3);
    for (let i = 0; i < count; i++) {
      const [paint] = pool.splice(Math.floor(Math.random()*pool.length), 1);
      recipe = this.engine.add(recipe, paint, 1 + Math.floor(Math.random()*4));
    }
    const hex = this.engine.mix(recipe)!;
    return { recipe, hex, name: colorName(hex) };
  }
}
