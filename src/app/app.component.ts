import { ModePicker } from './mode-picker';
import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { GameState } from './core/services/game-state.service';
import { PaintingEngineService } from './features/game/services/painting-engine.service';
import { PaintPalette } from './features/game/components/paint-palette';
import { PaintingCanvas } from './features/game/components/painting-canvas';
import { SwatchBook } from './features/swatch-book/swatch-book';
import { Statistics } from './features/statistics/statistics';

@Component({
  selector: 'app-root',
  imports: [ModePicker, DecimalPipe, PaintingCanvas, PaintPalette, SwatchBook, Statistics],
  providers: [GameState, PaintingEngineService],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  readonly game = inject(GameState);
  readonly board = this.game.board;

  finish(dialog: HTMLDialogElement) {
    if (this.game.result()) return;
    this.game.submit();
    if (this.game.result()) dialog.showModal();
  }

  // A quick tap after a drag may end without a synthetic click on mobile.
  finishTouch(event: PointerEvent, dialog: HTMLDialogElement) {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom) this.finish(dialog);
  }
}
