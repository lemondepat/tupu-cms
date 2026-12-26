import { createHmac } from 'node:crypto';
import { writeFileSync, readFileSync, mkdirSync, chmodSync } from 'node:fs';
import { dir } from '../admin.mjs';
import { join } from 'node:path';
const { previewSecret }=JSON.parse(readFileSync(join(dir,'local.json'),'utf8'));
const expires=Date.now()+7*86400000;
const ticket=expires+'.'+createHmac('sha256',previewSecret).update('local-reader-v1.'+expires).digest('hex');
const folder='.local/migration';
mkdirSync(folder,{recursive:true,mode:0o700});
const url='http://127.0.0.1:1337/academy?labs=1#local-review='+ticket;
const file=folder+'/打开本地审稿.html';
writeFileSync(file,'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>灵感图谱 · 本机预览</title><style>body{font:18px system-ui;margin:10vh auto;max-width:580px;padding:32px;color:#20242a;background:#f5f6f8}a{color:#101214}</style><h1>灵感图谱 · 本机预览</h1><p><a href="'+url+'">进入教程学院，预览未发布稿件</a></p><p>仅供本机审稿。请勿转发此文件。</p><script>location.replace('+JSON.stringify(url)+')</script></html>',{mode:0o600});
chmodSync(file,0o600);
console.log('已生成',file,'。有效至',new Date(expires).toLocaleString('zh-CN'));

