import { TestBed } from '@angular/core/testing';
import { palette } from '../../../core/models/paint.model';
import { colorName } from '../../../shared/utils/color';
import { references } from '../../../shared/utils/colour-references';
import { deltaE, lab } from '../../../shared/utils/distance';
import { GameEngine } from './game-engine.service';
import { TargetGenerator } from './target-generator.service';

describe('Perceptual target selection', () => {
  it('names reference shades and nearby colours using their appearance', () => {
    expect(Object.keys(references).length).toBeGreaterThan(250);
    expect(colorName('#ACE1AF')).toBe('Celadon');
    expect(colorName('#9966cd')).toBe('Amethyst');
    expect(colorName('#C75E41')).toBe('Terracotta');
    expect(colorName('#008080')).toBe('Teal');
    expect(colorName('#292919')).toBe('Graphite');
    for (const hex of ['#181809','#121200','#131314','#282816','#151513']) {
      expect(colorName(hex)).not.toMatch(/yellow|orange|gold|lemon|saffron/i);
    }
  });

  it('varies tone, hue and chroma while keeping every target reproducible', () => {
    const generator = TestBed.inject(TargetGenerator);
    const engine = TestBed.inject(GameEngine);
    let seed = 87;
    spyOn(Math,'random').and.callFake(() => {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      return seed/4294967296;
    });
    const rounds = Array.from({length:300},() => generator.generate());
    const points = rounds.map(r => lab(r.hex));
    const gaps = points.slice(1).map((point,i) => deltaE(point,points[i]));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(19.99);
    expect(new Set(rounds.map(r => r.name)).size).toBeGreaterThan(75);
    expect(new Set(rounds.map(r => r.hex)).size).toBeGreaterThan(260);
    expect(points.filter(([l]) => l < 30).length).toBeGreaterThan(10);
    expect(points.filter(([l]) => l > 65).length).toBeGreaterThan(60);
    expect(points.filter(([,a,b]) => Math.hypot(a,b) > 55).length).toBeGreaterThan(40);
    for (const axis of [1,2]) {
      expect(points.some(p => p[axis] < -25)).toBeTrue();
      expect(points.some(p => p[axis] > 25)).toBeTrue();
    }
    for (const round of rounds) {
      expect(round.hex).toMatch(/^#[A-F0-9]{6}$/);
      expect(Object.keys(round.recipe).every(key => palette.some(p => p === key))).toBeTrue();
      expect(engine.mix(round.recipe)).toBe(round.hex);
      expect(engine.score(round.recipe,round).percentage).toBe(100);
    }
  });
});
