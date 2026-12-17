import { TargetGenerator } from './features/game/services/target-generator.service';
import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';

describe('ColorLab', () => {
  it('renders the generated colour', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.componentInstance.game.start('easy');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(fixture.componentInstance.game.target()!.hex);
  });
});

describe('Difficulty', () => {
  it('waits for selection, locks the active round and scores both modes equally', () => {
    const target={name:'Ocean',hex:'#2357AB',recipe:{Blue:1}};
    const generate=spyOn(TestBed.inject(TargetGenerator),'generate').and.returnValue(target);
    spyOn(Storage.prototype,'getItem').and.returnValue(null);
    spyOn(Storage.prototype,'setItem');
    const fixture=TestBed.createComponent(AppComponent);
    const {game,board}=fixture.componentInstance;
    const root:HTMLElement=fixture.nativeElement;
    fixture.detectChanges();
    expect(generate).not.toHaveBeenCalled();
    expect(game.target()).toBeNull();
    for (const mode of ['easy','hard'] as const) {
      game.start(mode);
      fixture.detectChanges();
      board.begin('Red',{x:.5,y:.5});
      board.finish();
      game.start(mode==='easy'?'hard':'easy');
      game.next(true);
      fixture.detectChanges();
      expect(game.difficulty()).toBe(mode);
      expect(game.target()).toBe(target);
      expect(board.recipe()).toEqual({Red:1});
      expect(root.innerHTML.includes(target.hex)).toBe(mode==='easy');
      expect(root.textContent).toContain(target.name);
      game.submit();
      game.submit();
      fixture.detectChanges();
      expect(root.querySelector('.comparison')!.textContent).toContain(target.hex);
      expect(game.current()?.difficulty).toBe(mode);
      game.next(true);
      fixture.detectChanges();
    }
    expect(generate).toHaveBeenCalledTimes(2);
    const history=game.history.data();
    expect(history.count).toBe(2);
    expect(history.recent[0].percentage).toBe(history.recent[1].percentage);
    expect(history.best?.difficulty).toBe('easy');
  });
});
