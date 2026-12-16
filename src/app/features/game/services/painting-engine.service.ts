import { computed, inject, Injectable, signal } from '@angular/core';
import { Paint, paints, Recipe } from '../../../core/models/paint.model';
import { GameEngine } from './game-engine.service';

interface Point { x: number; y: number }
interface Stroke {
  paint: Paint;
  points: Point[];
  units: number;
  fraction: number;
}

@Injectable()
export class PaintingEngineService {
  private engine = inject(GameEngine);
  private history: Stroke[] = [];
  private active?: Stroke;
  private before: Recipe = {};
  private base = document.createElement('canvas');
  private surface?: HTMLCanvasElement;
  private frame = 0;
  readonly recipe = signal<Recipe>({});
  readonly mixture = computed(() => this.engine.mix(this.recipe()));
  readonly drawing = signal(false);
  readonly locked = signal(false);

  private get diameter() { return Math.min(this.base.width,this.base.height)*.16; }

  resize(canvas: HTMLCanvasElement) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.round(rect.width * devicePixelRatio);
    const h = Math.round(rect.height * devicePixelRatio);
    if (!w || !h || (this.surface === canvas && canvas.width === w && canvas.height === h)) return;
    this.surface = canvas;
    this.base.width = canvas.width = w;
    this.base.height = canvas.height = h;
    this.replay();
  }

  begin(paint: Paint, point: Point) {
    if (this.locked() || this.active || !this.surface) return;
    this.before = this.recipe();
    this.active = { paint, points:[point], units:1, fraction:1 };
    this.drawing.set(true);
    this.update();
  }

  extend(point: Point, pointerTravel = Infinity) {
    const stroke = this.active;
    if (!stroke) return;
    const prev = stroke.points[stroke.points.length-1];
    const length = Math.min(pointerTravel,
      Math.hypot((point.x-prev.x)*this.base.width, (point.y-prev.y)*this.base.height));
    if (!length) return;
    // Swept area (length * diameter) divided by the area of a dab.
    stroke.units += 4*length/(Math.PI*this.diameter);
    stroke.points.push(point);
    this.update();
  }

  private update() {
    const stroke = this.active!;
    this.recipe.set(this.engine.add(this.before, stroke.paint, stroke.units));
    if (!this.frame) this.frame = requestAnimationFrame(() => this.present());
  }

  finish() {
    if (!this.active) return;
    this.history.push(this.active);
    this.render(this.base,this.active,this.mixture()!);
    this.active = undefined;
    this.drawing.set(false);
    this.present();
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

  private replay() {
    this.base.getContext('2d')!.clearRect(0,0,this.base.width,this.base.height);
    let recipe: Recipe = {};
    for (const stroke of this.history) {
      recipe = this.engine.add(recipe,stroke.paint,stroke.units*stroke.fraction);
      this.render(this.base,stroke,this.engine.mix(recipe)!);
    }
    this.before = recipe;
    if (this.active) this.update();
    else this.recipe.set(recipe);
    this.present();
  }

  private present() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (!this.surface) return;
    const ctx = this.surface.getContext('2d')!;
    ctx.clearRect(0,0,this.base.width,this.base.height);
    ctx.drawImage(this.base,0,0);
    if (this.active) this.render(this.surface,this.active,this.mixture()!);
  }

  private render(canvas: HTMLCanvasElement, stroke: Stroke, mix: string) {
    const ctx = canvas.getContext('2d')!;
    const {width:w,height:h} = canvas;
    const diameter = this.diameter*Math.sqrt(stroke.fraction);
    const path = new Path2D();
    const first = stroke.points[0];
    const dab = stroke.points.length === 1;
    if (dab) path.arc(first.x*w,first.y*h,diameter/2,0,Math.PI*2);
    else {
      path.moveTo(first.x*w,first.y*h);
      for (let i=1;i<stroke.points.length;i++) {
        const p = stroke.points[i];
        const next = stroke.points[i+1];
        if (next) path.quadraticCurveTo(p.x*w,p.y*h,(p.x+next.x)*w/2,(p.y+next.y)*h/2);
        else path.lineTo(p.x*w,p.y*h);
      }
    }
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    // Wet crossings take the current recipe. Untouched paper takes pure paint.
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = ctx.strokeStyle = mix;
    // Feather the wet edge in two passes without sampling canvas pixels.
    if (dab) ctx.fill(path);
    else {
      ctx.globalAlpha = .38;
      ctx.lineWidth = diameter*1.04;
      ctx.stroke(path);
      ctx.globalAlpha = 1;
      ctx.lineWidth = diameter*.92;
      ctx.stroke(path);
    }
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = ctx.strokeStyle = paints[stroke.paint];
    if (dab) ctx.fill(path);
    else ctx.stroke(path);
    for (let i=1;!dab && i<=6;i++) {
      ctx.save();
      ctx.translate(Math.sin(i*7)*diameter*.49,Math.cos(i*7)*diameter*.49);
      ctx.lineWidth = diameter*(.016+.006*(i%4));
      ctx.globalAlpha = .32;
      ctx.stroke(path);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-atop';
    if (dab) {
      const x = first.x*w, y = first.y*h, radius = diameter/2;
      const rim = ctx.createRadialGradient(x,y,0,x,y,radius);
      rim.addColorStop(.52,'#ffffff00');
      rim.addColorStop(.8,'#ffffff14');
      rim.addColorStop(1,'#230f1026');
      ctx.fillStyle = rim;
      ctx.fill(path);
      ctx.beginPath();
      ctx.arc(x,y,radius*.76,3.6,4.6);
      ctx.strokeStyle = '#ffffff88';
      ctx.lineWidth = diameter*.04;
      ctx.stroke();
    } else {
      // Thin, stable ridges follow the stroke on both sides of the brush.
      for (const offset of [-.39,-.34,-.19,.23,.37,.43]) {
        ctx.save();
        ctx.translate(offset*diameter*.53,offset*diameter*.84);
        ctx.strokeStyle = offset < 0 ? '#ffffff26' : '#2b100b14';
        ctx.lineWidth = diameter*(offset === -.39 ? .048 : .017);
        ctx.stroke(path);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  ngOnDestroy() { cancelAnimationFrame(this.frame); }
}
