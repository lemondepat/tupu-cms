import assert from 'node:assert/strict';
export async function play(page,slug,step){
 const panel=page.locator('#practice .company-try');
 const sel=panel.locator('select'),box=panel.locator('[type=checkbox]'),slider=panel.locator('input[type=range]');
 const set=async (field,value,speech)=>{
  await field.evaluate(el=>{el.focus();el.scrollIntoView({block:'nearest'})});
  if(await field.evaluate(el=>el.tagName)==='SELECT')await field.selectOption({label:value});
  else await field.fill(value);
  await step(null,speech);
 };
 const check=panel.locator('.ct-controls-foot button');
 if(slug==='company-welcome-lab'){
   await set(sel.nth(0),'临时设计师','这位同事只来协助短期项目，邀请身份选临时设计师。');
   await set(sel.nth(1),'橱窗陈列','选中橱窗陈列团队。看右边的邀请卡，团队名字也变了。');
   await set(slider.first(),'2','把有效期调成两天。这里约定的是接受邀请的时间。');
   await step(check,'核对样卡。项目结束后，仍要按计划交接并收回相应权限。');
 }else if(slug==='company-budget-lab'){
   await set(slider.nth(0),'700','两名设计师每人上限七百金币。先调第一个滑块。');
   await set(slider.nth(1),'1200','项目最多花一千二百金币。把计费组上限设为这个数。');
   await step(box.first(),'让两人加入同一个计费组。看右侧，合计已用七百五十。');
   await step(check,'两人共用的余量只有四百五十。个人的剩余额度还要受这个数限制。');
 }else if(slug==='company-transfer-lab'){
   await step(box.nth(0),'这次交接只涉及两张画布。先勾选小齐的日景。');
   await step(box.nth(2),'再勾选夜景，备选稿和另一位作者的灯箱都留在原处。');
   await set(sel.first(),'小林','把小林选为接手员工。核对右侧的两张稿和接收方向。');
   await step(check,'确认交接单。回到实际项目时，还要让接手人核对画布能否打开。');
 }else{
   await set(sel.nth(0),'小林','先筛出小林的记录。这时只看到消费，先别急着合计。');
   await set(sel.nth(1),'全部','把类型切到全部。十点十四分的八十金币退款也出现了。');
   await set(panel.locator('input[type=number]'),'100','三笔消耗合计一百八十，减去退回的八十，填写一百。');
   await step(check,'再核对变动的方向。一次失败退回已经冲抵了对应的扣款。');
 }
 assert.equal(await panel.locator('.ct-message[data-ok=true]').count(),1);
}
