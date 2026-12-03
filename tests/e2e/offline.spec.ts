import { expect,test } from '@playwright/test';

test.use({serviceWorkers:'allow'});

test('cached PWA starts offline with existing local data', async ({page,context}, info)=>{
  test.skip(info.project.name !== 'desktop-chromium','Offline service worker smoke test on Chromium');
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/#/interne/home');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready','true');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  const marker='certifia-offline-qa';
  await page.evaluate(key=>localStorage.setItem(key,'persisted'),marker);
  try{
    const cached=await page.evaluate(async()=>{const keys=await caches.keys();const key=keys.find(k=>k.startsWith('certifia-hub-build-'));if(!key)return [];return (await (await caches.open(key)).keys()).map(r=>new URL(r.url).pathname);});
    expect(cached).toContain('/index.html');
    expect(cached.some(p=>/^\/assets\/.*\.js$/.test(p))).toBe(true);
    expect(cached).toContain('/src/legacy/hub.js');
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-hub-ready','true');
    await expect(page.locator('#main-content')).toBeVisible();
    expect(await page.evaluate(key=>localStorage.getItem(key),marker)).toBe('persisted');
    await page.goto('/#/formateur/trainer-calendar');
    await expect(page.locator('.av2-root')).toBeVisible();
    expect(errors).toEqual([]);
  }finally{await context.setOffline(false);}
});
