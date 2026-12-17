// Run against the production bundle. Input is synthesized for identical traces.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const variant = process.argv[2];
if (!['before','after'].includes(variant)) throw Error('Specify before or after');
const dir = 'docs/screenshots/renderer/'+variant;
mkdirSync(dir,{recursive:true});
const browser = await chromium.launch({channel:'chrome'});
try {
  for (const mobile of [false,true]) {
    const viewport = mobile ? {width:375,height:812} : {width:960,height:900};
    const page = await browser.newPage({viewport,deviceScaleFactor:2,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
    page.on('pageerror',error=>{ throw error; });
    await page.route('http://localhost/**',route=>route.fulfill({
      path:resolve('dist/colorlab/browser',new URL(route.request().url()).pathname.slice(1)||'index.html')
    }));
    const start=Date.now();
    await page.goto('http://localhost/');
    await page.getByRole('button',{name:'Easy',exact:true}).click();
    const canvas=page.locator('canvas');
    await canvas.waitFor({timeout:5000});
    const initial=Date.now()-start;
    await page.evaluate(mobile=>{
      const c=document.querySelector('canvas');
      // Synthetic events have no OS pointer to capture. Real capture is covered in game.spec.ts.
      c.setPointerCapture=()=>{};
      const send=(type,x,y)=>{
        const b=c.getBoundingClientRect();
        c.dispatchEvent(new PointerEvent('pointer'+type,{pointerId:8,isPrimary:true,
          pointerType:mobile?'touch':'mouse',clientX:b.left+x*b.width,clientY:b.top+y*b.height}));
      };
      const draw=points=>{
        send('down',...points[0]);
        for (const p of points.slice(1)) send('move',...p);
        send('up',...points.at(-1));
        c.dispatchEvent(new PointerEvent('pointerleave'));
      };
      window.tracePaint={send,draw};
    },mobile);
    const control=name=>page.getByRole('button',{name,exact:true}).click();
    const draw=async (paint,points)=>{
      await control(paint);
      await page.evaluate(p=>window.tracePaint.draw(p),points);
    };
    const shot=async name=>{
      await page.waitForTimeout(280);
      const b=await canvas.boundingBox();
      const width=Math.min(530,b.width+16);
      await page.screenshot({path:dir+'/'+name+'.png',clip:{
        x:b.x+(b.width-width)/2,y:b.y-6,width,height:b.height+12
      }});
    };
    if (!mobile) {
      for(const colour of ['Red','Blue']){
        await draw(colour,[[.5,.5]]);
        await shot(colour.toLowerCase());
        await control('Trash');
      }
      for(const [name,colour] of [['loop','Green'],['eight','Purple']]){
        const points=Array.from({length:141},(_,i)=>{
          const t=i/140*Math.PI*2;
          return name==='loop' ? [.5+.36*(i/140-.5)+.065*Math.sin(3*t),.5+.21*Math.cos(3*t)]
            : [.5+.21*Math.cos(t),.5+.22*Math.sin(t*2)];
        });
        await draw(colour,points);
        await shot(name);
        await control('Trash');
      }
      await draw('Red',[[.47,.49]]);
      await draw('Yellow',[[.52,.52]]);
      await shot('pair');
      await draw('Blue',[[.5,.42]]);
      await shot('trio');
      await control('Undo');
      await shot('undo');
      await page.getByText(/½ Toss half/).click();
      await shot('half');
      await control('Trash');
    } else {
      await draw('Purple',[[.43,.45]]);
      await draw('Blue',[[.53,.53]]);
      await shot('portrait');
      await page.setViewportSize({width:812,height:375});
      await shot('landscape');
      await page.setViewportSize(viewport);
      await shot('restored');
      await control('Trash');
    }
    await control('Red');
    const stats=await page.evaluate(async ()=>{
      const c=document.querySelector('canvas');
      const {send,draw}=window.tracePaint;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const measure=fn=>{const t=performance.now();fn();return performance.now()-t};
      const summary=values=>{
        const sorted=[...values].sort((a,b)=>a-b);
        return [sorted[Math.floor(values.length*.5)],sorted[Math.ceil(values.length*.95)-1]];
      };
      const times=[];
      send('down',.74,.5);
      let last=await frame();
      for(let i=1;i<=120;i++){
        const t=i/120*Math.PI*4;
        send('move',.5+.24*Math.cos(t),.5+.23*Math.sin(t*2));
        const now=await frame();times.push(now-last);last=now;
      }
      send('up',.74,.5);
      await frame();
      document.querySelector('[aria-label=Trash]').click();
      await frame();
      const deposits=[];
      for(let i=0;i<50;i++){
        document.querySelector(i%2?'[title=Red]':'[title=Blue]').click();
        deposits.push(measure(()=>draw([[.5+.12*Math.sin(i),.5+.11*Math.cos(i)]])));
        await frame();
      }
      const width=c.width,height=c.height;
      const badges=()=>Array.from(document.querySelectorAll('paint-palette b'),b=>b.textContent).join(',');
      await frame();
      if (badges()!=='×25,×25') throw Error('Unexpected 50-deposit recipe: '+badges());
      const resize=percent=>measure(()=>{
        c.style.width=percent;
        window.dispatchEvent(new Event('resize'));
      });
      const replay=[resize('90%'),resize('100%')];
      const half=measure(()=>document.querySelectorAll('fieldset button')[2].click());
      const undo=[];
      for (let i=0;i<10;i++) undo.push(measure(()=>document.querySelector('[aria-label=Undo]').click()));
      await frame();
      await frame();
      if (badges()!=='×10,×10') throw Error('Unexpected recipe after undo: '+badges());
      return {width,height,frames:summary(times),deposits:summary(deposits),total50:deposits.reduce((a,b)=>a+b),replay,half,undo:summary(undo)};
    });
    const report={initial,...stats};
    console.log(mobile?'mobile':'desktop',JSON.stringify(report));
    writeFileSync(dir+'/'+(mobile?'mobile':'desktop')+'.json',JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(2):v,2)+'\n');
    await page.close();
  }
} finally {await browser.close()}
