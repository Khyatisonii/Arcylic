import { computed, inject, Injectable, signal } from '@angular/core';
import { Paint, paints, Recipe } from '../../../core/models/paint.model';
import { GameEngine } from './game-engine.service';
import { insideWell, Point } from './mixing-surface';
import { PaintRenderer } from './paint-renderer';
import { rgb } from '../../../shared/utils/rgb';

interface Stroke {
  paint: Paint;
  segments: Point[][];
  fraction: number;
}

@Injectable()
export class PaintingEngineService {
  private engine = inject(GameEngine);
  private history: Stroke[] = [];
  private active?: { stroke: Stroke; recipe: Recipe; mix: string; outside: boolean };
  private renderer?: PaintRenderer;
  private surface?: HTMLCanvasElement;
  readonly recipe = signal<Recipe>({});
  readonly mixture = computed(() => this.engine.mix(this.recipe()));
  readonly drawing = signal(false);
  readonly locked = signal(false);

  resize(canvas: HTMLCanvasElement) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.round(rect.width * devicePixelRatio);
    const h = Math.round(rect.height * devicePixelRatio);
    if (!w || !h || (this.surface === canvas && canvas.width === w && canvas.height === h)) return;
    this.surface = canvas;
    this.renderer?.destroy();
    canvas.width = w;
    canvas.height = h;
    this.renderer = new PaintRenderer(canvas);
    this.replay();
  }

  begin(paint: Paint, point: Point) {
    if (this.locked() || this.active || !this.surface || !insideWell(point)) return;
    // Preview one deposit. Only a completed gesture publishes its recipe.
    const recipe = this.engine.add(this.recipe(), paint, 1);
    this.active = {
      stroke: { paint, segments:[[point]], fraction:1 }, outside:false,
      recipe, mix: this.engine.mix(recipe)!
    };
    this.prepare(this.active.stroke,this.active.mix,this.history.length);
    this.drawing.set(true);
    this.renderer!.preview();
  }

  extend(point: Point) {
    const active = this.active;
    if (!active) return;
    if (!insideWell(point)) {
      active.outside = true;
      return;
    }
    const segments = active.stroke.segments;
    if (active.outside) {
      this.renderer!.sweep(point);
      segments.push([point]);
      active.outside = false;
    } else {
      const points = segments[segments.length-1];
      const prev = points[points.length-1];
      if (point.x === prev.x && point.y === prev.y) return;
      this.renderer!.sweep(point,prev);
      points.push(point);
    }
    this.renderer!.preview();
  }

  finish() {
    if (!this.active) return;
    const {stroke,recipe} = this.active;
    this.history.push(stroke);
    this.recipe.set(recipe);
    this.renderer!.commit();
    this.endPreview();
  }

  cancel() {
    if (!this.active) return;
    this.renderer!.cancel();
    this.endPreview();
  }

  private endPreview() {
    this.active = undefined;
    this.drawing.set(false);
  }

  undo() {
    if (this.locked() || this.active) return;
    this.history.pop();
    this.replay();
  }

  halve() {
    if (this.locked() || this.active) return;
    for (const stroke of this.history) stroke.fraction /= 2;
    this.replay();
  }

  clear() {
    if (this.locked() || this.active) return;
    this.history = [];
    this.replay();
  }

  private prepare(stroke:Stroke, mix:string, index:number) {
    const renderer = this.renderer!;
    renderer.begin(rgb(paints[stroke.paint]),rgb(mix),stroke.fraction,index);
    for (const points of stroke.segments) {
      for (let i=0;i<points.length;i++) renderer.sweep(points[i],points[i-1]);
    }
  }

  private replay() {
    const renderer = this.renderer;
    if (!renderer) return;
    renderer.clear();
    let recipe: Recipe = {};
    for (const [index,stroke] of this.history.entries()) {
      recipe = this.engine.add(recipe,stroke.paint,stroke.fraction);
      this.prepare(stroke,this.engine.mix(recipe)!,index);
      renderer.commit(true);
    }
    this.recipe.set(recipe);
    if (this.active) this.prepare(this.active.stroke,this.active.mix,this.history.length);
    renderer.flush();
  }

  ngOnDestroy() { this.renderer?.destroy(); }
}
