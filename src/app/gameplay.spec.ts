import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { GameEngine } from './features/game/services/game-engine.service';
import { paints } from './core/models/paint.model';
import { rgb } from './shared/utils/color';
import { insideWell, wellPath } from './features/game/services/mixing-surface';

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

  it('matches hit testing to the well clip across aspect ratios', () => {
    const {canvas} = setup();
    const ctx = canvas.getContext('2d')!;
    for (const [w,h] of [[280,420],[1600,400]]) {
      const path = wellPath(w,h);
      for (const point of [{x:.02,y:.02},{x:.04,y:.5},{x:.5,y:.01},{x:.93,y:.1},{x:.8,y:.85}]) {
        expect(ctx.isPointInPath(path,point.x*w,point.y*h)).toBe(insideWell(point));
      }
    }
  });

  it('clips the brush at the curved edge and replays a split gesture as one deposit', () => {
    const {canvas,board,pixel} = setup();
    const alpha = (x:number,y:number) => canvas.getContext('2d')!
      .getImageData(Math.floor(x*canvas.width),Math.floor(y*canvas.height),1,1).data[3];
    board.begin('Red',{x:.01,y:.01});
    board.extend({x:.5,y:.5});
    board.finish();
    expect(board.recipe()).toEqual({});
    board.begin('Blue',{x:.07,y:.2});
    board.extend({x:.2,y:.5});
    board.extend({x:.5,y:-.1});
    board.extend({x:.8,y:.5});
    board.finish();
    expect(board.recipe()).toEqual({Blue:1});
    expect(alpha(.045,.2)).toBe(0);
    expect(alpha(.07,.2)).toBeGreaterThan(0);
    expect(pixel()[3]).toBe(0);
    canvas.style.height = '500px';
    board.resize(canvas);
    expect(alpha(.2,.5)).toBe(255);
    expect(alpha(.8,.5)).toBe(255);
    expect(alpha(.045,.2)).toBe(0);
    expect(pixel()[3]).toBe(0);
    board.halve();
    expect(board.recipe()).toEqual({Blue:.5});
    board.undo();
    expect(alpha(.2,.5)+alpha(.8,.5)).toBe(0);
    expect(board.recipe()).toEqual({});
  });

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

  it('counts completed gestures once, regardless of samples or duplicate releases', () => {
    const {board} = setup();
    for (const [index,samples] of [0,1,100].entries()) {
      const before = board.recipe();
      board.begin('Red',{x:.1,y:.5});
      for (let i=1;i<=samples;i++) board.extend({x:.1+.8*i/samples,y:.5});
      expect(board.recipe()).toEqual(before);
      board.finish();
      board.finish();
      expect(board.recipe()).toEqual({Red:index+1});
    }
    board.undo();
    board.begin('Blue',{x:.5,y:.5});
    board.finish();
    const mix = board.mixture();
    board.halve();
    expect(board.recipe()).toEqual({Red:1,Blue:.5});
    expect(board.mixture()).toBe(mix);
    board.begin('Red',{x:.5,y:.5});
    board.finish();
    expect(board.recipe()).toEqual({Red:2,Blue:.5});
    board.undo();
    board.halve();
    board.undo();
    expect(board.recipe()).toEqual({Red:.5});
  });

  it('discards a cancelled preview and preserves the previous pixels and history', () => {
    const {board,pixel,canvas} = setup();
    board.begin('Red',{x:.5,y:.5});
    board.finish();
    board.begin('Blue',{x:.5,y:.5});
    canvas.style.width = '300px';
    board.resize(canvas);
    expect(pixel()).toEqual([...rgb(TestBed.inject(GameEngine).mix({Red:1,Blue:1})!),255]);
    expect(board.recipe()).toEqual({Red:1});
    board.cancel();
    board.finish();
    expect(pixel()).toEqual([...rgb(paints.Red),255]);
    expect(board.recipe()).toEqual({Red:1});
    board.undo();
    expect(board.recipe()).toEqual({});
    expect(pixel()[3]).toBe(0);
  });

  it('scores a completed drag as one unit and resets for the next round', () => {
    const {game,board} = setup();
    const target = game.target();
    game.submit();
    expect(game.result()).toBeNull();
    board.begin('Green',{x:.2,y:.5});
    board.extend({x:.8,y:.5});
    board.finish();
    expect(board.recipe()).toEqual({Green:1});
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
