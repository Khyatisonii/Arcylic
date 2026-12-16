import { computed, inject, Injectable, signal } from '@angular/core';
import { Paint } from '../models/paint.model';
import { Score } from '../models/score.model';
import { Round, StorageService } from './storage.service';
import { GameEngine } from '../../features/game/services/game-engine.service';
import { TargetGenerator } from '../../features/game/services/target-generator.service';
import { PaintingEngineService } from '../../features/game/services/painting-engine.service';

@Injectable()
export class GameState {
  private generator = inject(TargetGenerator);
  private engine = inject(GameEngine);
  readonly board = inject(PaintingEngineService);
  readonly target = signal(this.generator.generate());
  readonly selected = signal<Paint>('Yellow');
  readonly result = signal<Score|null>(null);
  readonly history = inject(StorageService);
  readonly best = computed(() => this.history.data().byTarget[this.target().hex] ?? null);
  readonly current = signal<Round|null>(null);
  readonly personalBest = signal(false);
  readonly saved = computed(() => this.history.data().saved.some(r => r.id === this.current()?.id));
  readonly phase = computed(() => this.result() ? 'COMPLETED' : this.board.locked() ?
    'SUBMITTED' : this.board.mixture() ? 'PAINTING' : 'READY');

  submit() {
    if (this.phase() !== 'PAINTING' || this.board.drawing()) return;
    this.board.locked.set(true);
    const score = this.engine.score(this.board.recipe(),this.target());
    const {round,personalBest} = this.history.record(this.target(),score);
    this.current.set(round);
    this.personalBest.set(personalBest);
    this.result.set(score);
  }

  next() {
    if (!this.result()) return;
    let next = this.generator.generate();
    while (next.hex === this.target().hex) next = this.generator.generate();
    this.target.set(next);
    this.result.set(null);
    this.current.set(null);
    this.personalBest.set(false);
    this.board.locked.set(false);
    this.board.clear();
    this.selected.set('Yellow');
  }
}
