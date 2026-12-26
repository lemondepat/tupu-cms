import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile,readFile} from 'node:fs/promises';
const baseURL='http://127.0.0.1:1337';
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
const errs=[],results={};
try{
  const p=await browser.newPage({baseURL,serviceWorkers:'block',locale:'zh-CN'});
  const key=(await readFile('.local/migration/打开本地审稿.html','utf8')).match(/#local-review=([0-9a-f.]+)/)[1];
  await p.addInitScript(k=>sessionStorage.setItem('tupu.cms.local-review',k),key);
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>errs.push(e.message));
  await p.routeWebSocket('**/*',ws=>ws.close());
  await p.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith(baseURL+'/')?r.continue():r.abort());
  for(const k of ['help','faq']){
    results[k]={};
    await p.goto('/'+k);
    await p.waitForSelector('.library-results summary');
    const input=p.locator('.library-search input');
    for(const q of ['邀请码','注册','登录','白屏','页面空白','公司控制台','转交画布','预算','账单','审计日志','上架模板','发布作品','做同款','灵感空间','模板广场','创意工坊','插件','新建画布','数字资产','节点导航','评论','展示链接','个人设置','充值']){
      await input.fill(q);
      await p.waitForFunction((q)=>new URLSearchParams(location.search).get('q')===q,q);
      await p.locator('.library-results [role=status]').waitFor();
      results[k][q]=await p.locator('.library-results summary').allTextContents();
    }
  }
  const keys=Object.keys(results.help);
  for(const q of keys)console.log(q,results.help[q].length,results.faq[q].length,[...results.help[q],...results.faq[q]].slice(0,2).join(' · '));
  assert.deepEqual(errs,[]);
  assert.equal(keys.length, 24);
  for (const q of keys) assert(results.help[q].length || results.faq[q].length, q+' 没有匹配的稿件');
  await writeFile('.local/migration/after-search.json',JSON.stringify(results,null,2),{mode:0o600});
}finally{await browser.close()}
