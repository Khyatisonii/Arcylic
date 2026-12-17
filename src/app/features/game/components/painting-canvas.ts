import { AfterViewInit, Component, ElementRef, HostListener, inject, ViewChild } from '@angular/core';
import { GameState } from '../../../core/services/game-state.service';
import { paints } from '../../../core/models/paint.model';
import { insideWell, wellRadius } from '../services/mixing-surface';

@Component({
  selector: 'painting-canvas',
  host: { '[style.--well-radius]': 'radius' },
  template: `
    <div class="well">
    <canvas #canvas aria-label="Mix paint inside the white plate"
      (pointerdown)="start($event)" (pointermove)="move($event)"
      (pointerup)="stop($event)" (pointercancel)="stop($event)"
      (lostpointercapture)="stop($event)" (pointerleave)="leave()"></canvas>
    <svg viewBox="0 0 22 126" [style.left]="x" [style.top]="y" [attr.hidden]="hidden || null">
      <defs>
        <linearGradient id="metal">
          <stop stop-color="#424956"/><stop offset=".26" stop-color="#fafafa"/>
          <stop offset=".55" stop-color="#939daa"/><stop offset=".75" stop-color="#fff"/>
          <stop offset="1" stop-color="#454953"/>
        </linearGradient>
        <linearGradient id="wood">
          <stop stop-color="#391e12"/><stop offset=".35" stop-color="#c78245"/>
          <stop offset=".65" stop-color="#81421d"/><stop offset="1" stop-color="#25120d"/>
        </linearGradient>
      </defs>
      <rect x="6" y="64" width="10" height="61" rx="5" fill="url(#wood)"/>
      <path d="M11 0Q-6 34 8 51L7 75H15L14 51Q28 34 11 0" fill="url(#metal)"/>
      <path d="M11 0Q4 13 3 24Q7 20 11 23T19 20Q16 9 11 0" [attr.fill]="paints[game.selected()]"/>
      <path d="M10 6Q4 23 10 45" fill="none" stroke="#ffffff88" stroke-width="2"/>
      <path d="M7 68h8M7 71h8" stroke="#555"/>
    </svg>
    </div>`,
  styles: [`
    :host {
      display:block; min-height:0; min-width:0; overflow:clip;
      margin:clamp(3px,.7vh,8px) 0;
      padding:clamp(9px,1.5vw,21px);
      border-radius:var(--well-radius);
      background:linear-gradient(165deg,#fff 12%,#eeefef 42%,#fff 68%,#e6e6e4);
      box-shadow:inset 0 0 0 1px #d9d9d7,inset 0 3px 4px #fff,
        inset 0 -3px 5px #0001,0 3px 0 #cccac7,0 9px 12px -5px #3e342c40,0 15px 30px -10px #3e342c24;
    }
    .well {
      width:100%;height:100%;position:relative;border-radius:var(--well-radius);
      background:white;box-shadow:inset 0 5px 12px #52483629,inset 0 0 3px #52483638,
        0 2px 2px white,0 -1px 1px #9994;
    }
    canvas { display:block;width:100%;height:100%;border-radius:inherit;touch-action:none;cursor:none;
      filter:drop-shadow(1px 1.5px 1px #341e143d) drop-shadow(2px 4px 3px #261a1426);clip-path:inset(0 round var(--well-radius)); }
    svg { position:absolute;pointer-events:none;width:clamp(15px,2.5vh,22px);transform-origin:50% 0;
      transform:translateX(-50%) rotate(-24deg);filter:drop-shadow(5px 8px 4px #39211442);z-index:2; }
    svg {will-change:transform} svg[hidden] {display:none}
  `]
})
export class PaintingCanvas implements AfterViewInit {
  readonly radius = wellRadius;
  @ViewChild('canvas') canvas!: ElementRef<HTMLCanvasElement>;
  game = inject(GameState);
  board = this.game.board;
  paints = paints;
  x = '82%';
  y = '32%';
  hidden = false;
  private pointer?: number;
  private lastX = 0;
  private lastY = 0;
  private observer = new ResizeObserver(() => this.resize());

  ngAfterViewInit() {
    this.observer.observe(this.canvas.nativeElement);
    this.resize();
  }

  @HostListener('window:resize')
  resize() { this.board.resize(this.canvas.nativeElement); }

  private point(event: PointerEvent) {
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    const rect = this.canvas.nativeElement.getBoundingClientRect();
    const x = (event.clientX-rect.left)/rect.width;
    const y = (event.clientY-rect.top)/rect.height;
    this.x = x*100+'%';
    this.y = y*100+'%';
    this.hidden = event.pointerType === 'touch' || !insideWell({x,y});
    return {x,y};
  }

  start(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || this.pointer !== undefined || this.board.locked()) return;
    const canvas = this.canvas.nativeElement;
    const point = this.point(event);
    if (!insideWell(point)) return;
    canvas.setPointerCapture(event.pointerId);
    this.pointer = event.pointerId;
    this.board.begin(this.game.selected(),point);
  }

  move(event: PointerEvent) {
    if (this.pointer === undefined) this.point(event);
    else if (this.pointer === event.pointerId) {
      // A resized canvas can move under a stationary pointer.
      if (event.clientX !== this.lastX || event.clientY !== this.lastY) this.board.extend(this.point(event));
    }
  }

  stop(event: PointerEvent) {
    if (event.pointerId !== this.pointer) return;
    if (event.type === 'pointerup') {
      this.move(event);
      this.board.finish();
    } else {
      this.board.cancel();
    }
    this.pointer = undefined;
    this.hidden = event.pointerType !== 'mouse';
  }

  leave() { if (this.pointer === undefined) this.hidden = true; }
  ngOnDestroy() { this.observer.disconnect(); }
}
