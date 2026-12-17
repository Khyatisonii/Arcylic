import { Component, ElementRef, output, viewChild } from '@angular/core';
import { Difficulty } from './core/models/game.model';

@Component({
  selector: 'mode-picker',
  template: `
    <section aria-labelledby="choice">
      <div class="paints" aria-hidden="true"><i></i><i></i><i></i></div>
      <h2 id="choice">Choose your challenge</h2>
      <p>Mix eight paints to match the target color.</p>
      <div class="options">
        <button #easy aria-describedby="easy-info" (click)="choose.emit('easy')">
          <strong>Easy</strong><span aria-hidden="true">→</span>
        </button>
        <p id="easy-info">See the swatch, name and HEX code.</p>
        <button #hard aria-describedby="hard-info" (click)="choose.emit('hard')">
          <strong>Hard</strong><span aria-hidden="true">→</span>
        </button>
        <p id="hard-info">Match by eye using the swatch and name.</p>
      </div>
    </section>
  `,
  styles: `
    :host {margin:auto;width:min(100%,530px);text-align:center}
    section {padding:clamp(18px,5vw,44px);border-radius:30px;border:1px solid #eee9e2;box-shadow:0 14px 46px #39200212}
    h2 {font-size:clamp(24px,5vw,38px);letter-spacing:-.05em;margin:0}
    p {color:#655c53;margin:8px 0 0;line-height:1.45}
    .options {display:grid;gap:8px;margin-top:24px}
    .options p {margin:0 0 10px;font-size:14px}
    button {display:flex;align-items:center;justify-content:space-between;padding:12px 22px;border-radius:18px;
      font-size:21px;border:1px solid #fac659;background:linear-gradient(#ffdc88,#ffbf44);box-shadow:0 4px #ba7819}
    button:last-of-type {background:linear-gradient(#7958db,#5634b1);border-color:#6038bb;color:white;box-shadow:0 4px #36206f}
    button:hover {filter:brightness(1.04)}
    button:active {transform:translateY(2px)}
    .paints {display:flex;justify-content:center;margin-bottom:20px}
    i {width:48px;height:46px;margin:0 -3px;border-radius:55% 45% 50% 42%;background:radial-gradient(ellipse at 30% 19%,white,transparent 13%),radial-gradient(circle at 40% 35%,#ffffff40,transparent 46%,#0003 72%),#ec5036;box-shadow:0 5px 8px #32160226}
    i:nth-child(2){background-color:#ffbf14;transform:translateY(-7px)}
    i:last-child {background-color:#7044da}
    @media(max-height:480px){
      section {padding:10px}
      .paints {display:none}
      .options {grid-template-columns:1fr 1fr;margin-top:10px;column-gap:16px}
      button {grid-row:1}
    }
  `
})
export class ModePicker {
  private readonly easy = viewChild.required<ElementRef<HTMLButtonElement>>('easy');
  private readonly hard = viewChild.required<ElementRef<HTMLButtonElement>>('hard');

  focusMode(mode: Difficulty) {
    this[mode]().nativeElement.focus();
  }

  readonly choose = output<Difficulty>();
}
