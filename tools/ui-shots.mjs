import fs from 'node:fs';
import { launch, sleep } from 'file:///F:/ai/项目/期末考核/html/gamejam-mobile/tools/cdp.mjs';
const API='http://localhost:8080';
const BASE='F:/ai/项目/期末考核/web/';
const j=await (await fetch(API+'/api/team/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'第9组-影子农场',password:'jam2026',nickname:'周柏至',role:'策划'})})).json();
const token=j.data.member.token;
const b=await launch({width:1440,height:1000,mobile:false,port:9611});
await b.goto(API+'/index.html',{waitExpr:`document.readyState==='complete'`});
await b.eval(`localStorage.setItem('gamejam_token', ${JSON.stringify(token)})`);
await b.goto(API+'/index.html',{waitExpr:`!document.getElementById('view-workspace').classList.contains('d-none')`,timeout:12000});
await sleep(600);
// 统计页
await b.eval(`location.hash='stats'`);
await b.waitFor(`!document.getElementById('view-stats').classList.contains('d-none') && document.querySelectorAll('#healthCard .hb-row').length===5 && document.querySelectorAll('#reviewChart canvas').length>0 && document.querySelectorAll('#memberChart canvas').length>0`, 12000);
await sleep(900);
await b.screenshot(BASE+'docs/shots/17_健康度与风险预警.png',{fullPage:true});
console.log('health score:', await b.eval(`document.querySelector('#healthCard .health-score').innerText.replace(/\\s+/g,' ')`), '| risks:', await b.eval(`document.querySelectorAll('#riskList .risk-item').length`));
// 排期页（CPM 浮动时间）
await b.eval(`location.hash='schedule'`);
await b.waitFor(`!document.getElementById('view-schedule').classList.contains('d-none') && document.querySelectorAll('#schTimeline .sch-row').length>0`, 12000);
await sleep(500);
await b.screenshot(BASE+'docs/shots/18_排期_CPM浮动时间.png',{fullPage:true});
console.log('slack badges:', await b.eval(`Array.from(document.querySelectorAll('#schTimeline .sch-slack')).map(x=>x.textContent).join(' | ')`));
// 主页面 + 生成海报
await b.eval(`location.hash='mainpage'`);
await b.waitFor(`!document.getElementById('view-mainpage').classList.contains('d-none') && !!document.getElementById('posterBtn')`, 10000);
await sleep(600);
await b.click('#posterBtn');
await b.waitFor(`!!window.__posterCanvas`, 8000);
await sleep(300);
const dataUrl=await b.eval(`window.__posterCanvas.toDataURL('image/png')`);
fs.writeFileSync(BASE+'docs/shots/19_项目海报.png', Buffer.from(dataUrl.split(',')[1],'base64'));
console.log('poster saved bytes:', fs.statSync(BASE+'docs/shots/19_项目海报.png').size);
await b.screenshot(BASE+'docs/shots/20_主页面_海报按钮.png',{fullPage:true});
console.log('console errors:', JSON.stringify(b.errors.filter(e=>!/favicon/.test(e.url||''))));
await b.close();
