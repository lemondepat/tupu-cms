import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { base, credentials } from '../scripts/admin.mjs';
import { sections } from '../reader/data.ts';

const capture = async (page, name) => {
  if (process.env.CMS_CHECK_IMAGES) await page.screenshot({path: '.local/' + name + '.png', fullPage:true});
};
async function session(run) {
  const browser = await chromium.launch({ channel:'chrome' });
  const errors=[];
  try {
    await run(async width=>{
      const page=await browser.newPage({locale:'zh-CN',viewport:{width,height:860},colorScheme:'light'});
      page.on('pageerror', error=>errors.push(error.message));
      page.setDefaultTimeout(10000);
      await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
      return page;
    });
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
}

test('八个栏目、搜索和无效直链在空数据下没有预置内容', async()=>{
  await session(async open=>{
    const api=await (await fetch(base+'/reader-api/articles')).json();
    for(const width of [1366,390]){
      const p=await open(width);
      if(api.data.length) await p.route('**/reader-api/articles',r=>r.fulfill({json:{data:[]}}));
      for(const s of sections){
        await p.goto(base+s.path);
        await p.locator('.empty h2').waitFor();
        assert.equal(await p.locator('main h1').textContent(),s.title);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),s.path);
        assert.equal(await p.locator('nav[aria-label="内容栏目"] a').count(),8);
        assert.equal(await p.locator('a[href*="/admin"]').count(),0);
        assert.equal(await p.locator('main video, main img,main article').count(),0);
        if(s.key==='academy')await capture(p,'academy-'+width);
      }
      await p.getByRole('button',{name:'搜索'}).click();
      await p.getByText('暂无可搜索的内容').waitFor();
      await p.keyboard.press('Escape');
      await p.getByRole('button',{name:'切换到深色'}).click();
      assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
      if(width<850){
        await p.getByRole('button',{name:'切换导航'}).click();
        await p.locator('.topbar nav a[href="/academy"]').click();
        await p.locator('.empty h2').waitFor();
      }
      await p.goto(base+'/academy/not-in-catalog');
      await p.locator('.notice h1').waitFor();
      await p.close();
    }
  });
});

test('本机中文工作台和草稿编辑器可从空库开始编辑，测试不写入内容', async()=>{
  await session(async open=>{
    const p=await open(1440);
    await p.goto(base+'/admin/auth/login');
    await p.locator('input[type=email]').fill(credentials().email);
    await p.locator('input[type=password]').fill(credentials().password);
    await p.locator('button[type=submit]').click();
    await p.waitForURL(/\/admin\/?$/);
    await p.goto(base+'/admin/editorial');
    await p.getByRole('heading',{name:'内容工作台'}).first().waitFor();
    await p.getByText('新建文章',{exact:true}).first().waitFor();
    await capture(p,'desk');
    await p.getByText('新建文章',{exact:true}).first().click();
    const title=p.locator('input[name=title]');
    await title.waitFor();
    assert.equal(await title.inputValue(),'');
    const data=p.locator('.tupu-reader-data select').first();
    await data.waitFor({state:'attached'});
    assert.equal(await data.inputValue(),'');
    assert.ok((await data.locator('option').allTextContents()).includes('学习路径'));
    await capture(p,'create');
  });
});
