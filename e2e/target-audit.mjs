// Run with node e2e/target-audit.mjs from the repository root.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { writeFileSync, unlinkSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const file = './.target-audit-'+process.pid+'.mjs';
await build({stdin:{contents:`
  import '@angular/compiler';
  import { createEnvironmentInjector } from '@angular/core';
  import { GameEngine } from './src/app/features/game/services/game-engine.service';
  import { TargetGenerator } from './src/app/features/game/services/target-generator.service';
  export { palette } from './src/app/core/models/paint.model';
  export { lab, deltaE } from './src/app/shared/utils/distance';
  export { references } from './src/app/shared/utils/colour-references';
  export { colorName } from './src/app/shared/utils/color';
  export function setup(){
    const injector=createEnvironmentInjector([GameEngine,TargetGenerator]);
    return [injector.get(GameEngine),injector.get(TargetGenerator)];
  }`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',packages:'external',outfile:file});
const api=await import('../'+file);
unlinkSync(file);
const {lab,deltaE,setup,palette,references,colorName}=api;
const rawRandom=Math.random;
let seed=87;
function run(length,random){
  const [engine,generator]=setup();
  const mix=engine.mix.bind(engine);
  const recent=[], rows=[];
  let candidates=[];
  engine.mix=recipe=>{
    const hex=mix(recipe);
    const point=lab(hex);
    const gaps=recent.map(last=>deltaE(point,last));
    const rank=Math.min(Infinity,...gaps.map((g,i)=>g/(i?10:20)));
    candidates.push({hex,rank,point,gaps});
    return hex;
  };
  try {
    Math.random=random;
    for(let i=0;i<length;i++){
      candidates=[];
      const target=generator.generate();
      const n=candidates.length;
      const best=candidates.reduce((a,b)=>a.rank>=b.rank?a:b);
      assert.equal(target.hex,best.hex);
      assert(n<=48 && (best.rank>=1 || n===48));
      assert.match(target.hex,/^#[0-9A-F]{6}$/);
      assert(Object.entries(target.recipe).every(([p,q])=>palette.includes(p)&&q>0&&Number.isInteger(q)));
      assert.equal(mix(target.recipe),target.hex);
      assert.equal(engine.score(target.recipe,target).percentage,100);
      recent.unshift(best.point);
      recent.splice(8);
      const [l,a,b]=best.point;
      const c=Math.hypot(a,b), h=(Math.atan2(b,a)*180/Math.PI+360)%360;
      rows.push({...target,l,c,h,n,gaps:best.gaps});
    }
  } finally { Math.random=rawRandom; }
  return rows;
}
const rows=run(5000,()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const forced=run(12,()=>0);
assert(forced.some(r=>r.n===48));
const count=f=>rows.filter(f).length;
const bins=(key,limits,filter=()=>true)=>limits.map((v,i)=>count(r=>filter(r)&&r[key]>=v&&r[key]<(limits[i+1]??Infinity)));
const previous=rows.slice(1).map(r=>r.gaps[0]);
const older=rows.flatMap(r=>r.gaps.slice(1));
const summary={unique:new Set(rows.map(r=>r.hex)).size,names:new Set(rows.map(r=>r.name)).size,
  lightness:bins('l',[0,30,50,65,80]),chroma:bins('c',[0,10,30,55]),
  hue:bins('h',[0,60,120,180,240,300],r=>r.c>=10),
  previous:[previous.length,Math.min(...previous),previous.filter(d=>d<20).length],
  older:[older.length,Math.min(...older),older.filter(d=>d<10).length],
  attempts:Math.max(...rows.map(r=>r.n)),forced:forced.map(r=>r.n),
  darkErrors:count(r=>r.l<30&&/yellow|orange|gold|lemon|saffron/i.test(r.name)),
  white:count(r=>r.recipe.White>64),maxWhite:Math.max(...rows.map(r=>r.recipe.White||0)),
  descriptive:count(r=>!references[r.name]),references:Object.keys(references).length};
console.log(summary);

assert.equal(colorName('#292919'),'Graphite');
assert.equal(summary.darkErrors,0);
assert.equal(summary.previous[2]+summary.older[2],0);
const dir='docs/target-audit';
mkdirSync(dir,{recursive:true});
const sample=(f,n=6)=>[...new Map(rows.filter(f).map(r=>[r.name,r])).values()].slice(0,n);
const groups=[
  ['Consecutive rounds 01–06',rows.slice(0,6)],
  ['Consecutive rounds 07–12',rows.slice(6,12)],
  ['Dark · L* below 30',[{hex:'#292919',name:colorName('#292919')},...sample(r=>r.l<30,5)]],
  ['Muted · C* below 10',sample(r=>r.c<10)],
  ['Warm · hue 0–90°',sample(r=>r.c>30&&r.h<90)],
  ['Cool · hue 180–300°',sample(r=>r.c>30&&r.h>=180&&r.h<300)],
  ['Vivid · C* above 55',sample(r=>r.c>55)],
  ['Pastel · L* above 80',sample(r=>r.l>80&&r.c<35)],
  ['Descriptive names',sample(r=>!references[r.name])]
];
const exceptions=sample(r=>!references[r.name],20).map(({name,hex,recipe})=>{
  const [nearest,distance]=Object.entries(references).map(([n,h])=>[n,deltaE(lab(hex),lab(h))]).sort((a,b)=>a[1]-b[1])[0];
  return {name,hex,recipe,nearest,distance};
});
writeFileSync(dir+'/results.json',JSON.stringify({summary,exceptions,forced:forced.map(({hex,n,gaps})=>({hex,n,gaps}))},null,2)+'\n');
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage({viewport:{width:1010,height:800}});
  await page.setContent(`<style>
    body{margin:25px;color:#24262c;font:15px Arial} h1{margin:0 0 6px;letter-spacing:-1px}
    h2{font-size:16px;margin:20px 0 7px} section{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}
    i{display:block;height:55px;border-radius:8px;margin-bottom:5px;box-shadow:inset 0 0 0 1px #0001}
    code{display:block;color:#58606b;font-size:13px;margin-top:2px}
  </style><h1>Target colour review</h1>5,000 rounds · Seed 87 · Graphite is a fixed probe
  ${groups.map(([title,items])=>`<h2>${title}</h2><section>${items.map(r=>
    `<div><i style="background:${r.hex}"></i>${r.name}<code>${r.hex}</code></div>`).join('')}</section>`).join('')}`);
  await page.screenshot({path:dir+'/swatches.png',fullPage:true});
} finally { await browser.close(); }
