import { expect, Page, test } from '@playwright/test';

const endpoint='https://api.web3forms.com/submit';
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});
const dialog=(page:Page)=>page.getByRole('dialog',{name:"We'd love your feedback!"});

test.use({serviceWorkers:'block',trace:'off'});
test.beforeEach(async ({page})=>{
  await page.route('https://api.web3forms.com/**',route=>route.abort());
  await page.goto('/');
});

for (const [width,height] of [[320,568],[375,812],[768,1024],[1280,800],[568,320]]) {
  test('feedback fits '+width+'x'+height+' and preserves paint',async ({page})=>{
    await page.setViewportSize({width,height});
    await button(page,'Hard').click();
    await page.locator('canvas').click();
    const target=await page.locator('.target h2').innerText();
    const trigger=button(page,'Feedback');
    await expect(trigger).toBeInViewport();
    await trigger.focus();
    await page.keyboard.press('Enter');
    const modal=dialog(page);
    await expect(modal).toBeVisible();
    await expect(modal).toHaveAccessibleDescription(/helping us make Acrylic/);
    await expect(modal.getByRole('textbox')).toHaveCount(2);
    await expect(modal.getByLabel('Name')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(modal.getByLabel('Feedback',{exact:true})).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(button(page,'Cancel')).toBeFocused();
    expect(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(page.locator('.target h2')).toHaveText(target);
    await expect(page.locator('paint-palette b')).toHaveText('×1');
    await page.getByRole('button',{name:/Done/}).click();
    const result=page.getByRole('dialog',{name:'Round result'});
    const opener=result.getByRole('button',{name:'Feedback'});
    await opener.click();
    await button(page,'Cancel').click();
    await expect(opener).toBeFocused();
    await expect(result).toBeVisible();
  });
}

test('invalid input, rejection, retry and confirmed acceptance',async ({page})=>{
  let attempts=0;
  let release!:()=>void;
  const pending=new Promise<void>(resolve=>release=resolve);
  await page.route(endpoint,async route=>{
    const body=route.request().postDataJSON();
    expect(body.name).toBe('Sam');
    expect(body.message).toBe('Nice paints');
    expect(Object.keys(body).sort()).toEqual(['access_key','app','from_name','message','name','source','subject']);
    attempts++;
    if(attempts===1) await pending;
    await route.fulfill({json:{success:attempts===2}});
  });
  const trigger=button(page,'Feedback');
  await trigger.click();
  const form=dialog(page);
  const name=form.getByLabel('Name');
  const message=form.getByLabel('Feedback',{exact:true});
  const send=button(page,'Send feedback');
  await expect(send).toBeDisabled();
  await name.fill('  ');
  await message.fill('  ');
  await expect(form.getByText(/Enter a name/)).toBeVisible();
  await expect(form.getByText(/Enter feedback/)).toBeVisible();
  await expect(send).toBeDisabled();
  await name.fill(' Sam ');
  await message.fill(' Nice paints ');
  await send.click();
  await expect(button(page,'Sending...')).toBeDisabled();
  await expect(name).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(form).toBeVisible();
  release();
  await expect(form.getByRole('alert')).toContainText('try again');
  await expect(message).toHaveValue(' Nice paints ');
  await send.click();
  await expect(form.getByRole('status')).toContainText('Thank you');
  expect(attempts).toBe(2);
  await button(page,'Close').click();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(name).toHaveValue('');
  await expect(message).toHaveValue('');
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain('Nice paints');
});
