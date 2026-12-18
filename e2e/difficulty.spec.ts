import { expect, test } from '@playwright/test';

for (const mode of ['Easy','Hard']) {
  test(mode+' keyboard choice, full round, mode change and recovery', async ({page}) => {
    await page.goto('/');
    const button=(name:string)=>page.getByRole('button',{name,exact:true});
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(button('Easy')).toHaveAccessibleDescription(/HEX code/);
    await expect(button('Hard')).toHaveAccessibleDescription(/swatch and name/);
    await button('Easy').focus();
    await page.keyboard.press('Tab');
    await expect(button('Hard')).toBeFocused();
    await expect(button('Hard')).toHaveCSS('outline-style','solid');
    if (mode==='Easy') await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    const label=page.locator('.target .mode');
    await expect(label).toHaveText(mode+' mode');
    await expect(page.locator('.target h2')).not.toBeEmpty();
    await expect(page.locator('.target > .chip')).toBeVisible();
    await expect(page.locator('.target code')).toHaveCount(mode==='Easy'?1:0);
    await button('Red').click();
    await page.locator('canvas').click();
    const markup=await page.locator('app-root').innerHTML();
    const accessible=await page.locator('body').ariaSnapshot();
    await page.getByRole('button',{name:/Done/}).click();
    const result=page.getByRole('dialog',{name:'Round result'});
    await expect(result).toHaveAccessibleDescription(new RegExp(mode+' mode .*% match'));
    await expect(result.getByRole('heading')).toBeFocused();
    const comparison=page.locator('.comparison code');
    await expect(comparison).toHaveCount(2);
    const hex=await comparison.first().innerText();
    expect(hex).toMatch(/^#[0-9A-F]{6}$/);
    expect(markup.toUpperCase().includes(hex)).toBe(mode==='Easy');
    expect(accessible.includes(hex)).toBe(mode==='Easy');
    await button('Save to Swatch Book').click();
    await page.getByText('Next round',{exact:false}).click();
    await expect(label).toHaveText(mode+' mode');
    await page.locator('canvas').click();
    await page.getByRole('button',{name:/Done/}).click();
    await button('Change mode').focus();
    await page.keyboard.press('Enter');
    await expect(button(mode)).toBeFocused();
    await expect(button(mode)).toHaveCSS('outline-style','solid');
    await button(mode==='Hard'?'Easy':'Hard').click();
    await page.reload();
    await expect(button('Hard')).toBeVisible();
    await button('Swatch Book').click();
    await expect(page.locator('article')).toContainText(mode);
    const history=await page.evaluate(()=>JSON.parse(localStorage.getItem('colorlab.v1')!));
    expect(history.count).toBe(2);
    expect(history.recent.map((r:{difficulty:string})=>r.difficulty)).toEqual([mode.toLowerCase(),mode.toLowerCase()]);
    expect(history.best.difficulty).toBe(mode.toLowerCase());
  });

  test(mode+' fits narrow portrait and landscape',async ({page})=>{
    await page.setViewportSize({width:320,height:568});
    await page.goto('/');
    const fits=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await fits();
    await page.getByRole('button',{name:mode,exact:true}).click();
    await page.locator('canvas').click();
    for(const size of [{width:320,height:568},{width:568,height:320}]) {
      await page.setViewportSize(size);
      await expect(page.locator('.target .mode')).toBeInViewport();
      await expect(page.locator('fieldset button').last()).toBeInViewport();
      await fits();
    }
  });
}

test('native leave warning follows the round even without paint',async ({page})=>{
  const prompts:string[]=[];
  page.on('dialog',async dialog=>{
    prompts.push(dialog.type());
    await dialog.accept();
  });
  const button=(name:string|RegExp)=>page.getByRole('button',{name});
  const start=()=>button('Hard').click();
  const paint=()=>page.locator('canvas').click();
  const reload=async (warn:boolean)=>{
    prompts.length=0;
    await page.reload();
    await expect(button('Hard')).toBeVisible();
    expect(prompts).toEqual(warn ? ['beforeunload'] : []);
  };
  await page.goto('/');
  await reload(false);
  for (const mode of ['Easy','Hard']) {
    await button(mode).click();
    await reload(true);
  }
  for (const action of ['Trash','Undo']) {
    await start();
    await paint();
    await button(action).click();
    await expect(button(/Done/)).toBeDisabled();
    await reload(true);
  }
  for (const action of ['Submitted','Change mode','Next round']) {
    await start();
    await paint();
    await button(/Done/).click();
    await expect(page.getByRole('dialog',{name:'Round result'})).toBeVisible();
    if (action!=='Submitted') await button(action).click();
    await reload(action==='Next round');
  }
  prompts.length=0;
  await start();
  await paint();
  await page.goto('about:blank');
  expect(prompts).toEqual(['beforeunload']);
});

for (const width of [320,1280]) {
  test('Acrylic title and accessible heading at '+width+'px',async ({page})=>{
    await page.setViewportSize({width,height:width===320?568:800});
    await page.goto('/');
    const heading=page.getByRole('heading',{level:1,name:'Acrylic',exact:true});
    await expect(page).toHaveTitle('Acrylic');
    await expect(heading).toBeVisible();
    await page.getByRole('button',{name:'Easy',exact:true}).click();
    await expect(heading).toBeVisible();
    await page.getByRole('button',{name:'Menu',exact:true}).click();
    await expect(page.getByRole('dialog',{name:'Menu'})).toBeVisible();
    expect(await page.locator('body').ariaSnapshot()).not.toMatch(/colorlab/i);
  });
}
