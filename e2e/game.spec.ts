import { expect, Page, test } from '@playwright/test';
import { insideWell } from '../src/app/features/game/services/mixing-surface';

const button = (page:Page, name:string) => page.getByRole('button',{name,exact:true});
const book = (page:Page) => button(page,'Swatch Book').click();
const next = (page:Page) => page.getByText('Next round',{exact:false}).click();
const done = (page:Page) => page.getByRole('button',{name:/Done/});
const errors = new WeakMap<Page,string[]>();
test.beforeEach(async ({page}) => {
  const log:string[] = [];
  errors.set(page,log);
  page.on('pageerror',e => log.push(e.message));
  page.on('console',m => { if(m.type()==='error') log.push(m.text()); });
  await page.goto('/');
  await page.getByRole('button',{name:'Easy',exact:true}).click();
  await expect(page.locator('canvas')).toBeVisible();
});
test.afterEach(({page}) => {expect(errors.get(page)).toEqual([]);});

async function submit(page:Page, paint='Red') {
  await button(page,paint).click();
  await page.locator('canvas').click();
  await done(page).click();
  await expect(page.locator('.match')).toContainText('% match');
}
async function save(page:Page, paint='Red') {
  await submit(page,paint);
  await button(page,'Save to Swatch Book').click();
  await expect(page.getByText(/Saved to Swatch Book/)).toBeDisabled();
  await next(page);
}

test('complete round, empty guard, half, undo and trash', async ({page}) => {
  const hex = await page.locator('.target code').first().innerText();
  await expect(done(page)).toBeDisabled();
  const canvas = page.locator('canvas');
  const counts = page.locator('paint-palette b');
  for (const paint of ['Yellow','Blue','Purple']) {
    await button(page,paint).click();
    await canvas.click();
  }
  await expect(counts).toHaveText(['×1','×1','×1']);
  const mix = await page.locator('.mix code').innerText();
  await page.getByText(/½ Toss half/).click();
  await expect(counts).toHaveText(['×0.5','×0.5','×0.5']);
  await expect(page.locator('.mix code')).toHaveText(mix);
  await button(page,'Undo').click();
  await expect(counts).toHaveCount(2);
  await button(page,'Trash').click();
  await expect(counts).toHaveCount(0);
  await expect(done(page)).toBeDisabled();
  await submit(page);
  await expect(page.locator('.comparison code')).toHaveText([hex,'#E53935']);
  await expect(page.locator('.record')).toBeVisible();
  await next(page);
  await expect(page.locator('.target code').first()).not.toHaveText(hex);
  await expect(done(page)).toBeDisabled();
});

test('saving a result does not count twice',async ({page}) => {
  await save(page);
  await button(page,'Statistics').click();
  await expect(page.locator('dd').first()).toHaveText('1');
  await expect(page.locator('dd').last()).toHaveText('1');
});

test('book navigation preserves canvas',async ({page}) => {
  await page.locator('canvas').click();
  await book(page);
  await expect(page.locator('swatch-book')).toContainText('Save a finished mix');
  await button(page,'Back to painting').click();
  await expect(page.locator('paint-palette b')).toHaveText('×1');
});

test('persistent swatches search both colours and sort by date and score',async ({page}) => {
  await save(page);
  await save(page,'Blue');
  await page.reload();
  await page.getByRole('button',{name:'Easy',exact:true}).click();
  await book(page);
  const rows = page.locator('article');
  await expect(rows).toHaveCount(2);
  const order = page.getByLabel('Sort swatches');
  await expect(rows.first().locator('code').last()).toHaveText('#2462DE');
  await order.selectOption('old');
  await expect(rows.first().locator('code').last()).toHaveText('#E53935');
  await order.selectOption('high');
  const scores = (await rows.locator('strong').allTextContents()).map(parseFloat);
  expect(scores[0]).toBeGreaterThanOrEqual(scores[1]);
  const search = page.getByRole('searchbox');
  await search.fill('e53935');
  await expect(rows).toHaveCount(1);
  await search.fill('no matches here');
  await expect(rows).toHaveCount(0);
  await search.fill('');
  await search.fill(await rows.first().locator('b').innerText());
  await expect(rows.first()).toBeVisible();
});

test('statistics survive reload without saving',async ({page}) => {
  await submit(page);
  const score = (await page.locator('.match').innerText()).split(' ')[0];
  await page.reload();
  await page.getByRole('button',{name:'Easy',exact:true}).click();
  await button(page,'Statistics').click();
  await expect(page.locator('dd')).toHaveText(['1',score,score,'0']);
  await expect(page.locator('.scores b')).toHaveText(score);
});

test('deleting a saved swatch keeps history',async ({page}) => {
  await save(page);
  await book(page);
  await button(page,'Remove').click();
  await button(page,'Delete').click();
  await page.reload();
  await page.getByRole('button',{name:'Easy',exact:true}).click();
  await book(page);
  await expect(page.locator('article')).toHaveCount(0);
  await button(page,'Back to painting').click();
  await button(page,'Statistics').click();
  await expect(page.locator('dd').first()).toHaveText('1');
});

test('offline reload supports new targets and saved rounds', async ({page,context}) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
  });
  // Registration precedes the first install's asset downloads.
  await expect.poll(() => page.evaluate(async () => {
    const urls = ['/index.html', ...Array.from(document.scripts, script => script.src).filter(Boolean)];
    return (await Promise.all(urls.map(url => caches.match(url)))).every(Boolean);
  }), {timeout: 20000}).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button',{name:'Easy',exact:true}).click();
  const hex = await page.locator('.target code').first().innerText();
  await save(page);
  await expect(page.locator('.target code').first()).not.toHaveText(hex);
  await book(page);
  await expect(page.locator('article')).toHaveCount(1);
  await page.reload();
  await button(page,'Hard').click();
  await expect(page.locator('.target code')).toHaveCount(0);
  await submit(page);
  await expect(page.locator('.comparison code')).toHaveCount(2);
});

test('refresh recovers from damaged storage',async ({page}) => {
  for (const raw of ['{','{"version":1,"saved":[null]}']) {
    await page.evaluate(value=>localStorage.setItem('colorlab.v1',value),raw);
    await page.reload();
    await page.getByRole('button',{name:'Easy',exact:true}).click();
    await expect(done(page)).toBeDisabled();
    await save(page);
  }
});

for (const [layout,width,height,dpr] of [
  ['portrait',320,568,2], ['desktop',1280,800,1], ['landscape',568,320,2]
] as const) {
  test.describe(`well geometry in ${layout}`, () => {
    test.use({viewport:{width,height},deviceScaleFactor:dpr,isMobile:dpr===2,hasTouch:dpr===2});
    test('aligns the CSS well, pointer boundary and painted pixels',async ({page})=>{
      const canvas = page.locator('canvas');
      await expect.poll(()=>canvas.evaluate(node=>{
        const el=node as HTMLCanvasElement;
        const rect=el.getBoundingClientRect();
        return el.width===Math.round(rect.width*devicePixelRatio) &&
          el.height===Math.round(rect.height*devicePixelRatio);
      })).toBe(true);
      const rect=(await canvas.boundingBox())!;
      expect(await page.locator('.well').boundingBox()).toEqual(rect);
      await expect(page.locator('.well')).toHaveCSS('border-top-left-radius','32% 50%');
      // Probe either side of the true curve, beyond the anti-aliased fringe.
      const probes = [];
      for (const [x,y] of [[.064,.2],[.128,.1],[.32,0],[.5,0]]) {
        for (const u of [x,1-x]) for (const v of [y,1-y]) {
          for (const delta of [-3,3]) {
            const point={x:u,y:v+(v<.5 ? delta : -delta)/rect.height};
            expect(insideWell(point)).toBe(delta>0);
            probes.push(point);
          }
        }
      }
      const hits=await canvas.evaluate((el,points)=>{
        const r=el.getBoundingClientRect();
        return points.map(p=>document.elementFromPoint(r.x+p.x*r.width,r.y+p.y*r.height)===el);
      },probes);
      expect(hits).toEqual(probes.map(insideWell));

      const x=rect.width*.128, edge=rect.height*.1;
      await page.mouse.click(rect.x+x,rect.y+edge-3);
      await expect(done(page)).toBeDisabled();
      await page.mouse.click(rect.x+x,rect.y+edge+2);
      await expect(page.locator('paint-palette b')).toHaveText('×1');
      const alpha=await canvas.evaluate(node=>{
        const el=node as HTMLCanvasElement;
        const ctx=el.getContext('2d')!;
        return [-3,3].map(d=>ctx.getImageData(el.width*.128,el.height*.1+d*devicePixelRatio,1,1).data[3]);
      });
      expect(alpha).toEqual([0,255]);
    });
  });
}

test('reduced motion skips settling and keeps the same final shading and recipe', async ({page})=>{
  const canvas=page.locator('canvas');
  const snapshot=()=>canvas.evaluate(c=>(c as HTMLCanvasElement).toDataURL());
  await page.emulateMedia({reducedMotion:'reduce'});
  await button(page,'Red').click();
  await canvas.click();
  const still=await snapshot();
  await expect(page.locator('.mix code')).toHaveText('#E53935');
  await page.waitForTimeout(260);
  expect((await snapshot())===still).toBe(true);
  await button(page,'Trash').click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await canvas.click();
  await expect.poll(async()=> (await snapshot())===still).toBe(true);
  await expect(page.locator('paint-palette b')).toHaveText('×1');
  await expect(page.locator('.mix code')).toHaveText('#E53935');
});

test('the rim rejects mouse input and a pen can leave and return in one deposit',async ({page}) => {
  const canvas = page.locator('canvas');
  const rect = (await canvas.boundingBox())!;
  const counts = page.locator('paint-palette b');
  await page.mouse.click(rect.x+2,rect.y+2);
  await page.mouse.click(rect.x+rect.width/2,rect.y-4);
  await expect(counts).toHaveCount(0);
  const session = await page.context().newCDPSession(page);
  const pen = (type:'mousePressed'|'mouseMoved'|'mouseReleased',x:number,y:number) =>
    session.send('Input.dispatchMouseEvent',{type,pointerType:'pen',button:'left',
      buttons:type==='mouseReleased'?0:1,x:rect.x+x*rect.width,y:rect.y+y*rect.height});
  await pen('mousePressed',.25,.5);
  await pen('mouseMoved',.01,.01);
  await pen('mouseMoved',.75,.5);
  await pen('mouseReleased',.75,.5);
  await expect(counts).toHaveText('×1');
  expect(await canvas.evaluate(c => {
    const el = c as HTMLCanvasElement;
    return [.25,.5,.75].map(x => el.getContext('2d')!.getImageData(el.width*x,el.height/2,1,1).data[3]);
  })).toEqual([255,0,255]);
  await button(page,'Undo').click();
  await expect(counts).toHaveCount(0);
});

test('resize during a drag preserves the stroke',async ({page}) => {
  const canvas = page.locator('canvas');
  const rect = (await canvas.boundingBox())!;
  await page.mouse.move(rect.x+rect.width*.25,rect.y+rect.height*.5);
  await page.mouse.down();
  await page.mouse.move(rect.x+rect.width*.6,rect.y+rect.height*.5,{steps:8});
  const counts = page.locator('paint-palette b');
  await expect(counts).toHaveCount(0);
  await page.setViewportSize({width:780,height:700});
  await expect(counts).toHaveCount(0);
  await page.mouse.up();
  await expect(done(page)).toBeEnabled();
  await expect(counts).toHaveText('×1');
  await page.setViewportSize({width:960,height:680});
  await expect(counts).toHaveText('×1');
  await canvas.click();
  await expect(counts).toHaveText('×2');
  await button(page,'Undo').click();
  await expect(counts).toHaveText('×1');
  await expect(done(page)).toBeEnabled();
});

test('losing mouse capture discards the preview even after release', async ({page}) => {
  const canvas = page.locator('canvas');
  await canvas.click();
  await canvas.evaluate(element => element.addEventListener('pointermove', event => {
    element.releasePointerCapture((event as PointerEvent).pointerId);
  },{once:true}));
  await page.mouse.down();
  const rect = (await canvas.boundingBox())!;
  await page.mouse.move(rect.x+40,rect.y+40,{steps:4});
  await page.mouse.up();
  await expect(done(page)).toBeEnabled();
  await expect(page.locator('paint-palette b')).toHaveText('×1');
  await button(page,'Undo').click();
  await expect(page.locator('paint-palette b')).toHaveCount(0);
});

test.describe('mobile',()=>{
  test.use({viewport:{width:320,height:568},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  test('touch stays in the well and survives rotation',async ({page})=>{
    const canvas = page.locator('canvas');
    const rect = (await canvas.boundingBox())!;
    expect(rect.width).toBeGreaterThan(270);
    expect(rect.height).toBeGreaterThan(180);
    await page.touchscreen.tap(rect.x+3,rect.y+3);
    await expect(done(page)).toBeDisabled();
    await page.touchscreen.tap(rect.x+.35*rect.width,rect.y+.5*rect.height);
    await expect(page.locator('paint-palette b')).toHaveText('×1');
    for (const [width,height] of [[568,320],[320,568]]) {
      await page.setViewportSize({width,height});
      await expect.poll(()=>canvas.evaluate(c=>{
        const el=c as HTMLCanvasElement;
        return el.width===Math.round(el.getBoundingClientRect().width*devicePixelRatio) &&
          el.getContext('2d')!.getImageData(el.width*.35,el.height*.5,1,1).data[3]===255;
      })).toBe(true);
      await expect(page.locator('paint-palette b')).toHaveText('×1');
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    }
  });
  test('narrow layout and touch input',async ({page})=>{
    const palette = page.locator('paint-palette button');
    await expect(palette).toHaveCount(8);
    for(const control of await page.locator('fieldset button,paint-palette button').all())
      await expect(control).toBeInViewport({ratio:1});
    await button(page,'Purple').tap();
    const rect = (await page.locator('canvas').boundingBox())!;
    const session = await page.context().newCDPSession(page);
    for (let i=0;i<6;i++) await session.send('Input.dispatchTouchEvent',{
      type:i?'touchMove':'touchStart',touchPoints:[{x:rect.x+30+i*30,y:rect.y+50}]
    });
    const counts = page.locator('paint-palette b');
    await expect(counts).toHaveCount(0);
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await expect(counts).toHaveText('×1');
    await page.locator('canvas').tap();
    await expect(counts).toHaveText('×2');
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+60,y:rect.y+60}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    await expect(counts).toHaveText('×2');
    await expect(done(page)).toBeEnabled();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
    expect(await page.evaluate(()=>window.scrollY)).toBe(0);
    await done(page).tap();
    await expect(page.locator('.match')).toBeVisible();
    await expect(page.locator('dd').first()).toHaveText('1');
    await button(page,'Save to Swatch Book').tap();
    await expect(page.getByText(/Saved to Swatch Book/)).toBeDisabled();
    await next(page);
    await book(page);
    await expect(page.locator('article')).toHaveCount(1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  });
});
