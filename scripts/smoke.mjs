import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const port = Number(process.env.SMOKE_PORT || 4317);
const base = 'http://127.0.0.1:' + port;
const child = spawn(process.execPath, ['dist/server.cjs','--production'], {
  env:{...process.env,PORT:String(port),GEMINI_API_KEY:''}, stdio:'inherit'
});
let checks = 0;
const call = async (url, body) => {
  const res = await fetch(base+url, body === undefined ? {} : {
    method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  return [res.status,await res.json()];
};
try {
  let healthy = false;
  for(let i=0;i<50;i++){
    if (child.exitCode !== null) throw new Error('Server exited early');
    try{
      healthy=(await call('/api/health'))[0]===200;
      if(healthy)break;
    }catch{}
    await new Promise(r=>setTimeout(r,200));
  }
  assert.ok(healthy); checks++;
  const prices=[{date:'2025-01-02',close:100},{date:'2025-01-03',close:120},{date:'2025-01-06',close:90}];
  assert.equal((await call('/api/analytics',{prices}))[1].maxDrawdown,.25);checks++;
  assert.equal((await call('/api/analytics',{prices:[]}))[0],400);checks++;
  assert.equal((await call('/api/forecast',{prices:[]}))[0],400);checks++;
  const validPrices=Array.from({length:50},(_,i)=>({date:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),close:100+i+Math.sin(i)}));
  const [status,forecast]=await call('/api/forecast',{prices:validPrices});
  assert.equal(status,200);assert.ok(Number.isFinite(forecast.modelError.mae));checks++;
  const stocks=[{symbol:'A',sector:'IT',ltp:100,yearlyPctChng:12},{symbol:'B',sector:'IT',ltp:80,yearlyPctChng:-2}];
  assert.equal((await call('/api/insights',{stocks}))[1].bestPerformer.symbol,'A');checks++;
  assert.equal((await call('/api/chat',{messages:[{text:'sharpe'}]}))[0],200);checks++;
  assert.equal((await call('/api/nope'))[0],404);checks++;
  const page=await fetch(base);
  assert.equal(page.status,200);
  assert.match(await page.text(),/StockVision AI/);checks++;
  console.log(`${checks} HTTP smoke checks passed`);
} finally { child.kill(); }
