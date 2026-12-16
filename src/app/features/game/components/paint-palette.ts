import { Component, inject } from '@angular/core';
import { GameState } from '../../../core/services/game-state.service';
import { Paint, paints } from '../../../core/models/paint.model';

@Component({
  selector:'paint-palette',
  template:`
    @for (paint of order; track paint) {
      <button [attr.aria-label]="paint" [title]="paint" [attr.aria-pressed]="game.selected()===paint"
        [disabled]="board.locked() || board.drawing()" (click)="game.selected.set(paint)">
        <i [style.background-color]="paints[paint]"></i>
        @if (board.recipe()[paint]; as amount) { <b>×{{ format(amount) }}</b> }
      </button>
    }`,
  styles:[`
    :host {display:grid;grid-template-columns:repeat(4,1fr);justify-self:center;gap:clamp(5px,1vh,12px) clamp(12px,2vw,28px);padding:4px 0}
    button {position:relative;width:clamp(48px,min(17vw,8.5dvh),76px);aspect-ratio:1;background:none;border:0;padding:5px}
    i {display:block;height:100%;border-radius:54% 46% 49% 51% / 56% 52% 48% 44%;
      box-shadow:inset 2px 2px 3px #fff9,inset -4px -7px 7px #0004,0 7px 6px -4px #28190655;
      background-image:radial-gradient(ellipse 7% 3% at 29% 22%,white,transparent),
       radial-gradient(circle at 42% 35%,#ffffff32,transparent 60%);
      transition:transform .14s;position:relative}
    i:before,i:after {content:'';position:absolute;inset:18%;border-radius:55% 43% 57% 46%;
      transform:rotate(-24deg);box-shadow:inset 1px 3px 4px #0004, -1px -2px 2px #fff9,inset -2px -3px 3px #fff7;
      background:radial-gradient(ellipse 15% 6% at 60% 88%,white,transparent)}
    i:after {inset:41%;transform:rotate(35deg);box-shadow:1px 2px 2px #fff9,inset 1px 2px 3px #0004}
    button:nth-child(even) i {rotate:16deg}
    button[aria-pressed=true] {outline:2px solid #302b28;border-radius:50%}
    button:hover i {transform:scale(1.06)}
    b {position:absolute;right:-12px;top:0;background:#292625;color:white;padding:3px 6px;border-radius:20px;font-size:12px}
  `]
})
export class PaintPalette {
  game = inject(GameState);
  board = this.game.board;
  paints = paints;
  order: Paint[] = ['Yellow','Orange','Red','Purple','Blue','Green','White','Black'];
  format(amount:number) { return amount < .01 ? '<0.01' : +amount.toFixed(2); }
}
