// Smoke-test a complete touch workflow in a fresh local-only profile.
// All imported assets belong to this lesson. No login or uploads.
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {mkdir,readFile} from 'node:fs/promises';
import {facadeDrill,facadeEditor,facadeKey,facadeReceipt,sessionKey} from '../reader/facade-model.ts';
const host='http://127.0.0.1:1337',dir='.local/facade/touch';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
try{
 for(const [width,height] of [[390,844],[844,390],[320,760]]){
 const p=await browser.newPage({baseURL:host,viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN',colorScheme:width===320?'dark':'light',isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(4200);
 await p.routeWebSocket('**/*',socket=>socket.close());
 await p.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith(host+'/')?r.continue():(errors.push('unexpected'),r.abort()));
 const shot=async name=>{
 await p.waitForTimeout(310);
 await p.screenshot({path:dir+'/'+width+'-'+name+'.png'});
 assert.ok(await p.evaluate(()=>innerWidth===document.documentElement.scrollWidth));
 };
 const tap=name=>p.getByRole('button',{name,exact:true}).tap();
 const work=()=>p.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),sessionKey);
 const spin=n=>p.getByRole('spinbutton',{name:n+'数值',exact:true});
 try{
 await p.goto(facadeDrill+'&step=5');
 await tap('第二稿');await tap('带这稿去编辑');
 await p.waitForURL(host+facadeEditor);
 await p.getByText(/3 \/ 3/).waitFor();
 await shot('start');
 await tap('局部涂抹');await tap('显示涂抹范围');
 await shot('mask');
 const input=spin('亮度');
 assert.equal(await input.inputValue(),'9');
 await input.fill('7');await input.press('Tab');
 await shot('less');
 await tap('完成');
 const [file]=await Promise.all([p.waitForEvent('download'),tap('下载')]);
 const name=dir+'/'+width+'-edit.png';
 await file.saveAs(name);
 await tap('保存修改');
 await p.waitForURL(host+facadeDrill+'&step=5&editor=1');
 await tap('取回编辑稿');
 const snapshot=await work();
 assert.equal(snapshot.draft.localGrade.grade.brightness,7);
 const {receipt,grade}=await p.evaluate(([key,result])=>{
 const version=localStorage.getItem(key+'.active');
 return {receipt:JSON.parse(localStorage.getItem(result)),grade:JSON.parse(localStorage.getItem(key+'.'+version)).doc.grade};
 },[facadeKey,facadeReceipt]);
 assert.deepEqual(receipt,[true,true,true]);
 assert.deepEqual(grade,snapshot.draft.grade);
 await shot('back');
 await tap('检查交付');
 const [proof]=await Promise.all([p.waitForEvent('download'),tap('调色 PNG')]);
 const blob=await readFile(await proof.path());
 assert.ok(blob.equals(await readFile(name)),'取回的课堂稿与编辑器导出不一致');
 console.log(width,height,'两笔、局部提亮 7、三项通过，PNG 完全一致',blob.length);
 assert.deepEqual(errors,[]);
 }catch(e){await p.screenshot({path:dir+'/'+width+'-issue.png'});console.log((await p.locator('body').innerText()).slice(-260));throw e}
 finally{await p.close()}
 }
}finally{await browser.close()}
