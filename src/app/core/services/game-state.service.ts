import { computed, inject, Injectable, signal } from '@angular/core';
import { Paint } from '../models/paint.model';
import { Difficulty, Target } from '../models/game.model';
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
  private readonly round = signal<{difficulty: Difficulty; target: Target} | null>(null);
  readonly target = computed(() => this.round()?.target ?? null);
  readonly difficulty = computed(() => this.round()?.difficulty ?? null);

  start(difficulty: Difficulty) {
    if (this.round()) return;
    this.round.set({difficulty, target: this.generator.generate()});
    // Register before the next render so an immediate reload is protected.
    window.addEventListener('beforeunload', this.warnBeforeLeaving);
  }

  private readonly warnBeforeLeaving = (event: BeforeUnloadEvent) => {
    if (!this.unfinishedRound()) return;
    event.preventDefault();
    event.returnValue = true;
  };

  ngOnDestroy() {
    window.removeEventListener('beforeunload', this.warnBeforeLeaving);
  }

  readonly selected = signal<Paint>('Yellow');
  readonly result = signal<Score|null>(null);
  readonly history = inject(StorageService);
  readonly best = computed(() => {
    const target = this.target();
    return target ? this.history.data().byTarget[target.hex] ?? null : null;
  });
  readonly current = signal<Round|null>(null);
  readonly personalBest = signal(false);
  readonly saved = computed(() => this.history.data().saved.some(r => r.id === this.current()?.id));
  readonly unfinishedRound = computed(() =>
    this.round() !== null && !this.board.locked() && this.result() === null);
  readonly phase = computed(() => !this.round() ? 'SELECTING' : this.result() ? 'COMPLETED' : this.board.locked() ?
    'SUBMITTED' : this.board.mixture() ? 'PAINTING' : 'READY');

  submit() {
    const active = this.round();
    if (!active || this.phase() !== 'PAINTING' || this.board.drawing()) return;
    this.board.locked.set(true);
    window.removeEventListener('beforeunload', this.warnBeforeLeaving);
    const score = this.engine.score(this.board.recipe(),active.target);
    const {round,personalBest} = this.history.record(active.target,score,active.difficulty);
    this.current.set(round);
    this.personalBest.set(personalBest);
    this.result.set(score);
  }

  next(changeMode = false) {
    const difficulty = this.difficulty();
    if (!this.result() || !difficulty) return;
    this.round.set(null);
    this.result.set(null);
    this.current.set(null);
    this.personalBest.set(false);
    this.board.locked.set(false);
    this.board.clear();
    this.selected.set('Yellow');
    if (!changeMode) this.start(difficulty);
  }
}
