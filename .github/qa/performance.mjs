import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createServer} from './server.mjs';
const modules=process.env.QA_NODE_MODULES||fileURLToPath(new URL('./node_modules/',import.meta.url));
const require=createRequire(path.join(modules,'qa.cjs'));
const {default:lighthouse}=await import(pathToFileURL(path.join(modules,'lighthouse/core/index.js')));
const {default:desktop}=await import(pathToFileURL(path.join(modules,'lighthouse/core/config/desktop-config.js')));
const launcher=require('chrome-launcher');
const root=path.resolve(process.env.QA_SITE_ROOT||process.cwd()),out=path.resolve(process.env.QA_OUT||path.join(os.tmpdir(),'carl-gate26-qa'));
await fs.mkdir(path.join(out,'lighthouse'),{recursive:true});
const host=await createServer(root),rows=[],errors=[];
try{
 for(const route of ['/services/','/fr/services/','/contact/','/fr/contact/'])for(const device of ['mobile','desktop']){
  const label=route.replaceAll('/','_')+device;
  const chrome=await launcher.launch({chromePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',chromeFlags:['--headless=new','--no-first-run','--disable-background-networking','--disable-component-update','--disable-sync']});
  try{
   const result=await lighthouse(host.origin+route,{port:chrome.port,output:['json','html'],logLevel:'error',onlyCategories:['performance','accessibility','best-practices','seo'],blockedUrlPatterns:['https://*']},device==='desktop'?desktop:undefined);
   const l=result.lhr;
   for(const [i,ext] of ['json','html'].entries())await fs.writeFile(path.join(out,'lighthouse',label+'.lhr.'+ext),result.report[i]);
   const row={route,device,at:l.fetchTime,version:l.lighthouseVersion,userAgent:l.userAgent,
    scores:Object.fromEntries(Object.entries(l.categories).map(([k,v])=>[k,v.score*100])),
    metrics:Object.fromEntries(['largest-contentful-paint','total-blocking-time','cumulative-layout-shift','first-contentful-paint','speed-index'].map(k=>[k,l.audits[k].numericValue])),
    runtimeError:l.runtimeError,warnings:l.runWarnings,nonPassing:Object.values(l.audits).filter(a=>a.score!==null&&a.score!==1).map(a=>({id:a.id,title:a.title,score:a.score,displayValue:a.displayValue}))};
   rows.push(row);console.log(JSON.stringify(row));
   if(l.runtimeError||row.scores.performance<95||row.scores.seo<100||row.scores.accessibility<100||row.metrics['largest-contentful-paint']>2500||row.metrics['total-blocking-time']>200||row.metrics['cumulative-layout-shift']>.1)errors.push(label);
   await fs.writeFile(path.join(out,'lighthouse-results.json'),JSON.stringify({root,protocol:'One standard simulated mobile and one official desktop Lighthouse run per route; fresh headless Chrome per audit, gzip local origin, all HTTPS blocked, no Analytics consent. Backend disabled. Laboratory observations, not field CWV or full manual WCAG certification.',rows,errors},null,2));
  }finally{await chrome.kill();}
 }
}finally{await host.close();}
if(errors.length)process.exitCode=1;
