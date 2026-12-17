import { RGB } from '../../../core/models/paint.model';
import { Point, wellPath } from './mixing-surface';

interface Bounds { left:number; top:number; right:number; bottom:number }

// Reuse spatial waves across the whole session instead of evaluating trig
// for each pixel of each overlapping path segment.
const sine = Float32Array.from({length:16384},(_,i)=>Math.sin(i*Math.PI/8192));
function wave(t:number) { return sine[(t*(8192/Math.PI)) & 16383]; }

function union(a: Bounds | undefined, b: Bounds): Bounds {
  return a ? {
    left:Math.min(a.left,b.left), top:Math.min(a.top,b.top),
    right:Math.max(a.right,b.right), bottom:Math.max(a.bottom,b.bottom)
  } : b;
}

function smooth(t:number) {
  t = Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}

// Relief in brush radii, unlit sRGB and footprint strength (fourth channel).
class Layer {
  readonly height: Float32Array;
  readonly colour: Uint8ClampedArray;
  readonly crown: Uint8Array;
  constructor(pixels:number) {
    this.height = new Float32Array(pixels);
    this.colour = new Uint8ClampedArray(4*pixels);
    this.crown = new Uint8Array(pixels);
  }

  copy(source:Layer, rect:Bounds, stride:number) {
    for (let y=rect.top;y<rect.bottom;y++) {
      const start=y*stride+rect.left, end=y*stride+rect.right;
      this.height.set(source.height.subarray(start,end),start);
      this.crown.set(source.crown.subarray(start,end),start);
      this.colour.set(source.colour.subarray(4*start,4*end),4*start);
    }
  }
}

interface Deposit {
  pigment:RGB;
  mix:RGB;
  radius:number;
  phase:number;
  bounds?:Bounds;
}

// One cached surface and one working layer. The active footprint is a maximum,
// so retracing a gesture never creates a string of raised beads.
export class PaintRenderer {
  private readonly width:number;
  private readonly height:number;
  private readonly base:Layer;
  private readonly working:Layer;
  private readonly mask:Float32Array;
  private readonly image:ImageData;
  private readonly buffer = document.createElement('canvas');
  private readonly clip:Path2D;
  private readonly radius:number;
  private deposit?:Deposit;
  private dirty?:Bounds;
  private frame?:number;
  private generation = 0;
  private destroyed = false;
  private settling?:Bounds;
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private canvas: HTMLCanvasElement) {
    const scale = Math.min(1,1.25/window.devicePixelRatio,Math.sqrt(540000/(canvas.width*canvas.height)));
    const w = this.width = this.buffer.width = Math.max(1,Math.round(canvas.width*scale));
    const h = this.height = this.buffer.height = Math.max(1,Math.round(canvas.height*scale));
    this.base = new Layer(w*h);
    this.working = new Layer(w*h);
    this.mask = new Float32Array(w*h);
    this.image = new ImageData(w,h);
    this.clip = wellPath(canvas.width,canvas.height);
    this.radius = Math.min(w,h)*.105;
  }

  begin(pigment:RGB, mix:RGB, fraction:number, index:number) {
    this.stopMotion();
    this.deposit = {pigment,mix,radius:this.radius*Math.sqrt(fraction),phase:index*2.39996};
  }

  // Sweep a continuous capsule. Smooth spatial variation bends the shoulders
  // without introducing random changes between frames or history replays.
  sweep(end:Point, start:Point = end) {
    const d=this.deposit!;
    const w=this.width, h=this.height, r=Math.max(.6,d.radius);
    const ax=start.x*w, ay=start.y*h, bx=end.x*w, by=end.y*h;
    const vx=bx-ax, vy=by-ay, length2=vx*vx+vy*vy;
    const margin=r*1.3+Math.ceil(this.radius*.085)+2;
    const bounds={
      left:Math.max(0,Math.floor(Math.min(ax,bx)-margin)),
      top:Math.max(0,Math.floor(Math.min(ay,by)-margin)),
      right:Math.min(w,Math.ceil(Math.max(ax,bx)+margin)),
      bottom:Math.min(h,Math.ceil(Math.max(ay,by)+margin))
    };
    d.bounds=union(d.bounds,bounds);
    this.dirty=union(this.dirty,bounds);
    const {height,colour,crown}=this.working;
    const prev=this.base;
    const inv=1/r;
    for(let y=bounds.top;y<bounds.bottom;y++) {
      const dy=y+.5-ay;
      const v=(y+.5)*inv;
      const waveY=wave(v*4.3+d.phase);
      for(let x=bounds.left;x<bounds.right;x++) {
        const dx=x+.5-ax;
        const t=length2 ? Math.max(0,Math.min(1,(dx*vx+dy*vy)/length2)) : 0;
        const u=(x+.5)*inv;
        const px=(dx-t*vx)*inv, py=(dy-t*vy)*inv;
        const dist=px*px+py*py;
        if (dist>1.55) continue;
        const fold=wave(3.2*u+1.7*v+d.phase+waveY*.6);
        const warp=.068*waveY+.098*fold+.044*wave(5.8*v-4.3*u)+.014*wave(10*u+7*v);
        // Keep the cardinal extents stable while warping the shoulders.
        const shape=length2 ? 1 : .24+.76*Math.min(1,4*px*px*py*py);
        const q=1-dist*(1+warp*shape);
        if(q<=0) continue;
        const i=y*w+x;
        if(q<=this.mask[i]) continue;
        this.mask[i]=q;
        // Rounded meniscus and a softly folded crown.
        const ripple=.064*wave(u*4.5+v*2+d.phase+waveY+fold)+.03*wave(v*7-u*3+fold)+
          .009*wave(u*11+v*9+2*fold)+.003*wave(27*u+13*v+4*fold);
        const z=Math.sqrt(q)*(1+ripple)*r/this.radius;
        const old=prev.height[i];
        // A smooth union avoids a sharp normal discontinuity where two
        // deposits are equally tall. Saturate rather than stacking forever.
        height[i]=Math.sqrt(old*old+z*z/(1+.32*old*old));
        const k=i*4;
        const prior=old ? prev.colour[k+3]/255 : 0;
        const cover=smooth(q/(q+prior));
        const blend=smooth(Math.min(q,prior)*1.55);
        for(let c=0;c<3;c++) {
          const under=prev.colour[k+c];
          const pigment=under+(d.pigment[c]-under)*cover;
          colour[k+c]=pigment+(d.mix[c]-pigment)*blend;
        }
        colour[k+3]=255*Math.max(q,prior);
        // A tap has a compact colour reference. A moving brush has no
        // flat centreline, so its reflections continue across the path.
        crown[i]=length2 ? 0 : Math.round(255*smooth((q-.88)*9));
      }
    }
  }

  preview() {
    if (this.frame === undefined) this.schedule(()=>this.flush());
  }

  private schedule(callback:FrameRequestCallback) {
    if (this.destroyed) return;
    const generation=++this.generation;
    this.frame=requestAnimationFrame(now=>{
      // A cancelled callback must never consume a newer frame on this canvas.
      if (generation!==this.generation) return;
      this.frame=undefined;
      callback(now);
    });
  }

  private cancelFrame() {
    ++this.generation;
    if (this.frame!==undefined) cancelAnimationFrame(this.frame);
    this.frame=undefined;
  }

  commit(replay=false) {
    const bounds=this.deposit!.bounds!;
    this.base.copy(this.working,bounds,this.width);
    this.deposit=undefined;
    if (replay || this.motion.matches) {
      this.resetMask(bounds);
      if (!replay) this.flush();
      return;
    }
    this.settling=bounds;
    const start=performance.now();
    const settle=(now:number)=>{
      const t=this.motion.matches ? 1 : Math.min(1,Math.max(0,(now-start)/190));
      this.dirty=bounds;
      this.flush((1-t)**2);
      // Drawing may have triggered teardown or replacement of this deposit.
      if (this.settling!==bounds) return;
      if (t<1) this.schedule(settle);
      else {
        this.settling=undefined;
        this.resetMask(bounds);
      }
    };
    settle(start);
  }

  cancel() {
    const bounds=this.deposit!.bounds!;
    this.working.copy(this.base,bounds,this.width);
    this.deposit=undefined;
    this.resetMask(bounds);
    this.dirty=bounds;
    this.flush();
  }

  private resetMask(b:Bounds) {
    for(let y=b.top;y<b.bottom;y++) this.mask.fill(0,y*this.width+b.left,y*this.width+b.right);
  }

  clear() {
    if (this.destroyed) return;
    this.cancelFrame();
    this.deposit=undefined;
    this.settling=undefined;
    this.mask.fill(0);
    this.base.height.fill(0);
    this.working.height.fill(0);
    this.image.data.fill(0);
    this.buffer.getContext('2d')!.clearRect(0,0,this.width,this.height);
    this.canvas.getContext('2d')!.clearRect(0,0,this.canvas.width,this.canvas.height);
    this.dirty=undefined;
  }

  private stopMotion() {
    if (this.settling) {
      this.dirty=this.settling;
      this.resetMask(this.settling);
      this.settling=undefined;
      this.flush();
    }
  }

  destroy() {
    this.destroyed=true;
    this.cancelFrame();
    this.settling=undefined;
    this.dirty=undefined;
  }

  // One upper-left softbox. The slope controls diffuse falloff and a broad
  // reflected lobe with a smaller hot centre. Shadows follow the same light.
  flush(pulse=0) {
    if (this.destroyed) return;
    this.cancelFrame();
    const b=this.dirty;
    if (!b) return;
    this.dirty=undefined;
    const w=this.width, h=this.height;
    const {height:z,colour,crown}=this.working;
    const pixels=this.image.data;
    const span=Math.max(1,Math.round(this.radius*.085));
    const scale=this.radius/span;
    for(let y=b.top;y<b.bottom;y++) {
      for(let x=b.left;x<b.right;x++) {
        const i=y*w+x, k=i*4;
        if(!z[i]) {
          pixels[k+3]=0;
          continue;
        }
        const slope=scale*(.225+.065*pulse*this.mask[i]);
        const nx=(z[x>=span?i-span:i]-z[x<w-span?i+span:i])*slope;
        const ny=(z[y>=span?i-w*span:i]-z[y<h-span?i+w*span:i])*slope;
        const norm=1/Math.sqrt(1+nx*nx+ny*ny);
        const lit=(.78-.39*nx-.49*ny)*norm;
        const sx=nx+.27, sy=ny+.34;
        const glint=1/(1+21*(sx*sx+sy*sy));
        // Preserve the unlit reference at the crown, taper into the lit shoulders.
        const shoulder=1-crown[i]/255;
        const gloss=shoulder*(.24*glint+.63*glint**3+.51*glint**14);
        const light=1+shoulder*(.62*lit-.51);
        for(let c=0;c<3;c++) {
          const value=colour[k+c]*light;
          pixels[k+c]=value+(255-value)*gloss;
        }
        pixels[k+3]=255*smooth(z[i]*Math.sqrt(this.radius)*.85);
      }
    }
    const bw=b.right-b.left,bh=b.bottom-b.top;
    this.buffer.getContext('2d')!.putImageData(this.image,0,0,b.left,b.top,bw,bh);
    const ctx=this.canvas.getContext('2d')!;
    ctx.save();
    ctx.beginPath();
    const x=Math.floor(b.left*this.canvas.width/w), y=Math.floor(b.top*this.canvas.height/h);
    ctx.rect(x,y,Math.ceil(b.right*this.canvas.width/w)-x,Math.ceil(b.bottom*this.canvas.height/h)-y);
    ctx.clip();
    ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
    ctx.clip(this.clip);
    ctx.drawImage(this.buffer,0,0,this.canvas.width,this.canvas.height);
    ctx.restore();
  }
}
