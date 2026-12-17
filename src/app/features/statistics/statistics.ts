import { Component, inject } from '@angular/core';
import { TitleCasePipe, DecimalPipe } from '@angular/common';
import { StorageService } from '../../core/services/storage.service';

@Component({
  selector:'game-statistics',
  imports:[DecimalPipe,TitleCasePipe],
  template:`
    <dl>
      <div><dt>Rounds</dt><dd>{{data().count}}</dd></div>
      <div><dt>Average match</dt><dd>{{(data().count ? data().sum/data().count : 0) | number:'1.0-2'}}%</dd></div>
      <div><dt>Highest score</dt><dd>{{(data().best?.percentage ?? 0) | number:'1.0-2'}}%</dd></div>
      <div><dt>Saved swatches</dt><dd>{{data().saved.length}}</dd></div>
    </dl>
    @if (data().best; as best) {
      <h3>Best result · {{best.name}} @if(best.difficulty){ · {{best.difficulty | titlecase}} }</h3>
      <div class="pair">
        <span><i [style.background]="best.hex"></i>Target {{best.hex}}</span>
        <span><i [style.background]="best.mix"></i>Your mix {{best.mix}}</span>
      </div>
      <h3>Recent scores</h3>
      <div class="scores">
        @for (round of data().recent; track round.id) {
          <div><b [title]="round.name"><i [style.background]="round.hex"></i>{{round.percentage | number:'1.0-2'}}%</b>@if(round.difficulty){<span>{{round.difficulty | titlecase}}</span>}</div>
        }
      </div>
    }
  `,
  styles:[`
    dl,.pair {display:grid;grid-template-columns:1fr 1fr;gap:8px}
    dl div,b {background:#f8f6f2;border-radius:14px;padding:12px}
    dt,span {font-size:13px;color:#655c53}
    dd {margin:0;font-size:22px;font-weight:800}
    i {display:block;border-radius:10px;height:44px;margin-bottom:4px;box-shadow:inset 0 0 0 1px #0001}
    .scores {display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
    b {padding:6px 10px;font-size:13px}
    .scores span {display:block;margin-top:6px}
    b i {display:inline-block;width:11px;height:11px;margin:0 5px 0 0}
  `]
})
export class Statistics {
  data = inject(StorageService).data;
}
