import { Component, computed, inject, signal } from '@angular/core';
import { TitleCasePipe, DatePipe, DecimalPipe } from '@angular/common';
import { StorageService } from '../../core/services/storage.service';

@Component({
  selector:'swatch-book',
  imports:[TitleCasePipe,DatePipe,DecimalPipe],
  template:`
    <div class="filters">
      <input type="search" aria-label="Search swatches" placeholder="Name or HEX" #search
        (input)="query.set(search.value)">
      <select #order aria-label="Sort swatches" (change)="sort.set(order.value)">
        <option value="new">Newest first</option><option value="old">Oldest first</option>
        <option value="high">Highest score</option><option value="low">Lowest score</option>
      </select>
    </div>
    @for (entry of entries(); track entry.id) {
      <article>
        <header><b>{{ entry.name }}</b><strong>{{entry.percentage | number:'1.0-2'}}%</strong></header>
        <div class="pair">
          <span><i [style.background]="entry.hex"></i>Target <code>{{entry.hex}}</code></span>
          <span><i [style.background]="entry.mix"></i>Your mix <code>{{entry.mix}}</code></span>
        </div>
        <footer>
          <div>@if(entry.difficulty){ {{entry.difficulty | titlecase}} · }{{entry.date | date:'mediumDate'}} · {{entry.date | date:'shortTime'}}<br>
            Target best {{store.data().byTarget[entry.hex] | number:'1.0-2'}}%</div>
          @if (confirming() === entry.id) {
            <button (click)="confirming.set(null)">Cancel</button>
            <button (click)="store.remove(entry.id); confirming.set(null)">Delete</button>
          } @else {
            <button (click)="confirming.set(entry.id)">Remove</button>
          }
        </footer>
      </article>
    } @empty {
      <p>{{store.data().saved.length ? 'No matches. Try another name or HEX.' : 'Save a finished mix to see it here.'}}</p>
    }
  `,
  styles:[`
    :host {display:block;text-align:left}
    .filters,header,footer,.pair {display:flex;align-items:center;gap:8px;justify-content:space-between}
    .filters {margin:18px 0}
    input,select {border:1px solid #dedbd6;padding:10px;border-radius:12px;font:inherit;font-size:14px;min-width:0;background:white;color:inherit}
    input {flex:1}
    article {padding:15px;border:1px solid #e8e4df;border-radius:18px;margin:12px 0}
    header {font-size:19px}
    .pair {margin:12px 0}
    span {flex:1;font-size:13px}
    code {display:inline-block;font-weight:bold}
    i {display:block;height:54px;border-radius:10px;box-shadow:inset 0 0 0 1px #0001;margin-bottom:5px}
    footer {font-size:13px;color:#675e55;flex-wrap:wrap}
    footer div {margin-right:auto}
    button {border:0;background:#fbefeb;color:#982f24;padding:10px;border-radius:10px;font-weight:bold}
    p {text-align:center;padding:22px 0}
  `]
})
export class SwatchBook {
  store = inject(StorageService);
  query = signal('');
  sort = signal('new');
  confirming = signal<number|null>(null);
  entries = computed(() => {
    const term = this.query().trim().toLowerCase();
    const order = this.sort();
    return this.store.data().saved.filter(r =>
      [r.name,r.hex,r.mix].some(value => value.toLowerCase().includes(term))
    ).sort((a,b) => {
      if (order === 'low') return a.percentage-b.percentage;
      if (order === 'high') return b.percentage-a.percentage;
      const time = a.date-b.date || a.id-b.id;
      return order === 'old' ? time : -time;
    });
  });
}
