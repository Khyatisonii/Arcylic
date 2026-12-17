import { Recipe } from './paint.model';

export interface Target {
  readonly recipe: Recipe;
  readonly hex: string;
  readonly name: string;
}

export type Difficulty = 'easy' | 'hard';
