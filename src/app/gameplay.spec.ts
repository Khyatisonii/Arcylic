import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { GameEngine } from './features/game/services/game-engine.service';
import { paints } from './core/models/paint.model';
import { rgb } from './shared/utils/color';
import { insideWell, wellPath } from './features/game/services/mixing-surface';

describe('Painting and gameplay', () => {
  function setup() {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.componentInstance.game.start('easy');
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

  it('includes exact edges symmetrically and rejects points just beyond them', () => {
    for (const [x,y] of [[0,.5],[.064,.2],[.128,.1],[.32,0],[.5,0]]) {
      for (const u of [x,1-x]) for (const v of [y,1-y]) {
        expect(insideWell({x:u,y:v})).withContext(`edge ${u},${v}`).toBeTrue();
        const step = v === .5 ? {x:u === 0 ? -1e-8 : 1e-8,y:0}
          : {x:0,y:v < .5 ? -1e-8 : 1e-8};
        expect(insideWell({x:u+step.x,y:v+step.y})).toBeFalse();
        expect(insideWell({x:u-step.x,y:v-step.y})).toBeTrue();
      }
    }
  });

  it('matches the Canvas clip either side of each curved end even at extreme aspect ratios', () => {
    const {canvas} = setup();
    const ctx = canvas.getContext('2d')!;
    for (const [w,h] of [[283,219],[1165,269],[340,90],[96,2048],[2048,96]]) {
      const path = wellPath(w,h);
      // Known points on the 32% × 50% end arcs, offset by two backing pixels.
      for (const [x,y] of [[.064,.2],[.128,.1],[.32,0],[.5,0]]) {
        for (const u of [x,1-x]) for (const v of [y,1-y]) {
          for (const sign of [-1,1]) {
            const py = v*h + (v < .5 ? sign : -sign)*2;
            const label = `${w}×${h} at ${u*w},${py}`;
            expect(insideWell({x:u,y:py/h})).withContext(label).toBe(sign===1);
            expect(ctx.isPointInPath(path,u*w,py)).withContext(label).toBe(sign===1);
          }
        }
      }
    }
  });

  it('keeps off-centre deposit positions and fractional quantities through repeated resizes', () => {
    const {board,canvas} = setup();
    const left = {x:.22,y:.31}, right = {x:.76,y:.69};
    board.begin('Red',left);
    board.finish();
    board.halve();
    board.begin('Blue',right);
    board.finish();
    const mix = board.mixture();
    for (const [width,height] of [[283,219],[340,90],[1165,269],[219,420],[283,219]]) {
      canvas.style.width = width+'px';
      canvas.style.height = height+'px';
      board.resize(canvas);
      const {width:w,height:h} = canvas;
      const data = canvas.getContext('2d')!.getImageData(0,0,w,h).data;
      // Measure both dab centres from their actual painted extents.
      for (const [side,point] of [left,right].entries()) {
        let minX=w, minY=h, maxX=-1, maxY=-1;
        for (let y=0;y<h;y++) for (let x=Math.floor(side*w/2);x<Math.floor((side+1)*w/2);x++) {
          if (data[4*(y*w+x)+3] < 128) continue;
          minX=Math.min(minX,x); maxX=Math.max(maxX,x);
          minY=Math.min(minY,y); maxY=Math.max(maxY,y);
        }
        expect(Math.abs((minX+maxX+1)/2-point.x*w)).toBeLessThanOrEqual(1);
        expect(Math.abs((minY+maxY+1)/2-point.y*h)).toBeLessThanOrEqual(1);
      }
      expect(board.recipe()).toEqual({Red:.5,Blue:1});
      expect(board.mixture()).toBe(mix);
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

  it('reconstructs the same shaded image after undo, cancellation and resolution changes', () => {
    spyOn(window,'matchMedia').and.returnValue({matches:true} as MediaQueryList);
    const {board,canvas,game} = setup();
    const engine=TestBed.inject(GameEngine);
    const image=()=>canvas.toDataURL();
    board.begin('Yellow',{x:.4,y:.5});
    board.extend({x:.55,y:.54});
    board.finish();
    board.begin('Blue',{x:.5,y:.5});
    board.finish();
    const original=image();
    const recipe={Yellow:1,Blue:1};
    const expected=engine.score(recipe,game.target()!);
    board.begin('Black',{x:.48,y:.53});
    board.finish();
    expect(image()===original).toBeFalse();
    board.undo();
    expect(image()===original).toBeTrue();
    board.begin('Red',{x:.5,y:.52});
    board.extend({x:.8,y:.4});
    board.cancel();
    expect(image()===original).toBeTrue();
    for(const [width,height] of [[1800,900],[220,400],[400,200]]) {
      canvas.style.width=width+'px';
      canvas.style.height=height+'px';
      board.resize(canvas);
      expect(board.recipe()).toEqual(recipe);
      expect(board.mixture()).toBe(expected.mixture);
      expect(engine.score(board.recipe(),game.target()!)).toEqual(expected);
    }
    expect(image()===original).toBeTrue();
    board.halve();
    expect(image()===original).toBeFalse();
    expect(board.recipe()).toEqual({Yellow:.5,Blue:.5});
    game.submit();
    expect(game.result()).toEqual(expected);
  });

  it('keeps the full history and exact recipe after fifty overlapping deposits', () => {
    const {board,canvas}=setup();
    for(let i=0;i<50;i++) {
      board.begin(i%2?'Red':'Blue',{x:.5+.1*Math.sin(i),y:.5+.1*Math.cos(i)});
      board.finish();
    }
    const mix=board.mixture();
    expect(board.recipe()).toEqual({Red:25,Blue:25});
    canvas.style.width='480px';
    board.resize(canvas);
    board.halve();
    expect(board.mixture()).toBe(mix);
    for(let i=0;i<10;i++) board.undo();
    expect(board.recipe()).toEqual({Red:10,Blue:10});
    expect(board.mixture()).toBe(mix);
    board.clear();
    expect(board.recipe()).toEqual({});
  });

  it('scores a completed drag as one unit and resets for the next round', () => {
    const {game,board} = setup();
    const target = game.target()!;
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
    expect(game.target()!.hex).not.toBe(target.hex);
    expect(board.recipe()).toEqual({});
    expect(game.phase()).toBe('READY');
  });
  describe('renderer frame ownership', () => {
    function deposit(reduced=false) {
      const media=window.matchMedia('(prefers-reduced-motion: reduce)');
      spyOnProperty(media,'matches').and.returnValue(reduced);
      spyOn(window,'matchMedia').and.returnValue(media);
      const state=setup();
      const frames:FrameRequestCallback[]=[];
      spyOn(window,'requestAnimationFrame').and.callFake(fn=>frames.push(fn)-1);
      const cancel=spyOn(window,'cancelAnimationFrame');
      const draw=spyOn(state.canvas.getContext('2d')!,'drawImage').and.callThrough();
      state.board.begin('Red',{x:.5,y:.5});
      state.board.finish();
      expect(cancel).toHaveBeenCalledWith(0);
      expect(frames.length).toBe(reduced ? 1 : 2);
      expect(draw).toHaveBeenCalled();
      draw.calls.reset();
      return {...state,frames,draw,cancel};
    }

    it('rejects old frames after resize and replay on the same canvas', () => {
      const {canvas,board,draw,frames,cancel,pixel}=deposit();
      canvas.style.width='275px';
      board.resize(canvas);
      expect(cancel).toHaveBeenCalledWith(1);
      expect(draw).toHaveBeenCalled();
      const before=pixel();
      draw.calls.reset();
      frames[1](performance.now());
      expect(draw).not.toHaveBeenCalled();
      expect(frames.length).toBe(2);
      expect(pixel()).toEqual(before);
      expect(board.recipe()).toEqual({Red:1});
    });

    it('prevents a stale settle from consuming the next gesture preview', () => {
      const {board,draw,frames,cancel}=deposit();
      board.begin('Blue',{x:.3,y:.5});
      expect(cancel).toHaveBeenCalledWith(1);
      draw.calls.reset();
      frames[1](performance.now()+300);
      expect(draw).not.toHaveBeenCalled();
      expect(cancel).not.toHaveBeenCalledWith(2);
      frames[2](performance.now());
      expect(draw).toHaveBeenCalledTimes(1);
      board.cancel();
      expect(board.recipe()).toEqual({Red:1});
    });

    it('keeps a cleared surface empty when a cancelled frame arrives', () => {
      const {board,draw,frames,pixel}=deposit();
      board.clear();
      frames[1](performance.now());
      expect(draw).not.toHaveBeenCalled();
      expect(pixel()[3]).toBe(0);
      expect(frames.length).toBe(2);
    });

    it('invalidates both preview and settle on component destruction', () => {
      const {fixture,draw,frames,cancel}=deposit();
      fixture.destroy();
      expect(cancel).toHaveBeenCalledWith(1);
      frames[0](performance.now());
      frames[1](performance.now());
      expect(draw).not.toHaveBeenCalled();
      expect(frames.length).toBe(2);
    });

    it('does not reschedule when teardown occurs inside the settling draw', () => {
      const {fixture,draw,frames}=deposit();
      draw.and.callFake(()=>fixture.destroy());
      frames[1](0);
      expect(draw).toHaveBeenCalledTimes(1);
      expect(frames.length).toBe(2);
    });

    it('renders immediately without settling under reduced motion', () => {
      const {frames,draw,pixel}=deposit(true);
      frames[0](0);
      expect(draw).not.toHaveBeenCalled();
      expect(pixel()[3]).toBe(255);
      expect(frames.length).toBe(1);
    });
  });

});
