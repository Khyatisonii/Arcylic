import { TestBed } from '@angular/core/testing';
import { paints, palette, Recipe } from '../../../core/models/paint.model';
import { colorName, hex, rgb } from '../../../shared/utils/color';
import { deltaE, lab, similarity } from '../../../shared/utils/distance';
import { GameEngine } from './game-engine.service';
import { TargetGenerator } from './target-generator.service';

describe('Colour engine', () => {
  const engine = new GameEngine();

  it('preserves all eight pure pigments', () => {
    expect(palette).toEqual(['Red','Yellow','Blue','Orange','Green','Purple','White','Black']);
    for (const p of palette) {
      expect(engine.mix({ [p]: .5 })).toBe(paints[p]);
      expect(hex(rgb(paints[p]))).toBe(paints[p]);
    }
    expect(colorName('#FFFFFF')).toBe('White');
    expect(colorName('#FF0000')).toBe('Red');
  });

  it('validates inputs', () => {
    expect(() => rgb('#12345G')).toThrowError(RangeError);
    expect(() => hex([256,0,0])).toThrowError(RangeError);
    for (const amount of [-1, NaN, Infinity])
      expect(() => engine.add({Red:2}, 'Red', amount)).toThrowError(RangeError);
    expect(() => engine.mix({Pink:1} as Recipe)).toThrowError(RangeError);
  });

  it('combines optical coefficients independently of order and scale', () => {
    const initial = {Yellow: 1};
    const recipe = engine.add(initial, 'Blue', 2);
    expect(initial).toEqual({Yellow:1});
    expect(engine.halve(recipe)).toEqual({Yellow:.5,Blue:1});
    expect(engine.mix(recipe)).toBe(engine.mix({Blue:1,Yellow:.5}));
    expect(engine.mix(recipe)).not.toBe(engine.mix(initial));
    const [r,g,b] = rgb(engine.mix({Yellow:1,Blue:1})!);
    expect(g).toBeGreaterThan(Math.max(r,b));
  });

  it('reproduces targets exactly and excludes empty submissions', () => {
    const generator = TestBed.inject(TargetGenerator);
    for (let i=0; i<100; i++) {
      const target = generator.generate();
      expect(Object.keys(target.recipe).length).toBeGreaterThanOrEqual(2);
      expect(engine.mix(target.recipe)).toBe(target.hex);
      expect(engine.score(target.recipe,target).percentage).toBe(100);
      expect(engine.score({},target)).toEqual({mixture:null,percentage:0});
    }
  });

  it('matches CIEDE2000 reference pairs including achromatic colours', () => {
    expect(deltaE([50,2.6772,-79.7751],[50,0,-82.7485])).toBeCloseTo(2.0425,4);
    expect(deltaE([50,0,0],[50,-1,2])).toBeCloseTo(2.3669,4);
    expect(deltaE(lab('#FFFFFF'),lab('#000000'))).toBeCloseTo(100,3);
  });

  it('decreases with distance within the percentage range', () => {
    const near = similarity('#000000','#111111');
    const far = similarity('#000000','#FFFFFF');
    expect(near).toBeLessThan(100);
    expect(near).toBeGreaterThan(far);
    expect(far).toBeGreaterThanOrEqual(0);
  });
});
