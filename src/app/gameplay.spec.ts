import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { GameEngine } from './features/game/services/game-engine.service';
import { paints } from './core/models/paint.model';
import { rgb } from './shared/utils/color';

describe('Painting and gameplay', () => {
  function setup() {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const game = fixture.componentInstance.game;
    const board = game.board;
    const root: HTMLElement = fixture.nativeElement;
    const canvas = root.querySelector('canvas')!;
    canvas.style.width = '400px';
    canvas.style.height = '200px';
    board.resize(canvas);
    const pixel = () => Array.from(canvas.getContext('2d')!.getImageData(canvas.width/2,canvas.height/2,1,1).data);
    return { game, board, canvas, pixel, root, fixture };
  }

  it('selects eight paints without depositing pigment', () => {
    const {game,board,root} = setup();
    const buttons = root.querySelectorAll<HTMLButtonElement>('paint-palette button');
    expect(buttons.length).toBe(8);
    buttons.forEach(button => {
      button.click();
      expect(game.selected()).toBe(button.title);
      expect(Object.keys(paints)).toContain(button.title);
    });
    expect(board.recipe()).toEqual({});
  });

  it('renders crossings, halves all paint and restores previous strokes', () => {
    const {board,pixel,canvas} = setup();
    const middle = {x:.5,y:.5};
    board.begin('Red',middle);
    board.finish();
    expect(pixel()).toEqual([...rgb(paints.Red),255]);
    board.begin('Blue',middle);
    board.finish();
    const mix = board.mixture()!;
    expect(pixel()).toEqual([...rgb(mix),255]);
    board.halve();
    expect(board.recipe()).toEqual({Red:.5,Blue:.5});
    expect(board.mixture()).toBe(mix);
    canvas.style.width = '300px';
    board.resize(canvas);
    expect(pixel()).toEqual([...rgb(mix),255]);
    board.undo();
    expect(board.recipe()).toEqual({Red:.5});
    expect(pixel()).toEqual([...rgb(paints.Red),255]);
    board.clear();
    expect(pixel()[3]).toBe(0);
    expect(board.recipe()).toEqual({});
  });

  it('deposits by distance, locks scoring and resets for the next round', () => {
    const {game,board} = setup();
    const target = game.target();
    game.submit();
    expect(game.result()).toBeNull();
    board.begin('Green',{x:.2,y:.5});
    board.extend({x:.8,y:.5});
    board.finish();
    expect(board.recipe().Green!).toBeGreaterThan(1);
    const recipe = board.recipe();
    game.submit();
    expect(game.result()).toEqual(TestBed.inject(GameEngine).score(recipe,target));
    board.begin('Red',{x:0,y:0});
    board.undo();
    board.clear();
    board.halve();
    expect(board.recipe()).toEqual(recipe);
    game.next();
    expect(game.target().hex).not.toBe(target.hex);
    expect(board.recipe()).toEqual({});
    expect(game.phase()).toBe('READY');
  });
});
