/* Fully intercepted QA. Reserved .invalid API fixture; no live submissions or GA4 hits. */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createServer,readPublic} from './server.mjs';
const modules=process.env.QA_NODE_MODULES||fileURLToPath(new URL('./node_modules/',import.meta.url));
const require=createRequire(path.join(modules,'qa.cjs'));
const {chromium}=require('playwright-core');
const AxeBuilder=require('@axe-core/playwright').default;
const root=path.resolve(process.env.QA_SITE_ROOT||process.cwd());
const out=path.resolve(process.env.QA_OUT||path.join(os.tmpdir(),'carl-gate26-qa'));
await fs.mkdir(path.join(out,'screenshots'),{recursive:true});
const server=await createServer(root),rows=[],errors=[];
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,
  args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run']});
async function test(name,fn){try{const details=await fn();rows.push({name,status:'pass',...details});console.log('PASS '+name);}catch(e){errors.push({name,error:String(e),stack:e.stack});console.log('FAIL '+name+': '+String(e));}}
async function local(width=1440,js=true,choice=false){
 const ctx=await browser.newContext({viewport:{width,height:1000},javaScriptEnabled:js,reducedMotion:'reduce',serviceWorkers:'block'});
 await ctx.route('**/*',route=>new URL(route.request().url()).origin===server.origin?route.continue():route.abort());
 if(choice!==null)await ctx.addInitScript(choice=>localStorage.setItem('cl.analytics-consent.v1',JSON.stringify({version:1,analytics:choice,savedAt:Date.now()})),choice);
 return ctx;
}
const fixtureEndpoint='https://steaforms.example.invalid/inquiries';
async function simulation({consent=true,response='success',javascript=true,configured=true,config={}}={}){
 const ctx=await browser.newContext({viewport:{width:1280,height:1000},javaScriptEnabled:javascript,reducedMotion:'reduce',serviceWorkers:'block'});
 const sent=[],google=[],unexpected=[];
 await ctx.addInitScript(consent=>{
  Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false});
  if(consent!==null)localStorage.setItem('cl.analytics-consent.v1',JSON.stringify({version:1,analytics:consent,savedAt:Date.now()}));
 },consent);
 await ctx.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(req.url()===fixtureEndpoint){
     sent.push({method:req.method(),url:req.url(),body:req.postData()||'',headers:req.headers()});
     if(response==='network')return route.abort('failed');
     await new Promise(resolve=>setTimeout(resolve,180));
     if(response==='success')return route.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});
     if(response==='malformed')return route.fulfill({status:200,contentType:'application/json',body:'<script>window.injected=true</script>'});
     if(response==='false')return route.fulfill({status:200,contentType:'application/json',body:'{"ok":false}'});
     const status=Number(response)||400;
     return route.fulfill({status,contentType:'application/json',body:'{"errors":[{"message":"<img src=x onerror=window.injected=true>"}]}'});
   }
   if(url.origin==='https://carlleger.github.io'){
     try{
      const data=await readPublic(root,url.pathname);
      if(configured&&url.pathname==='/assets/js/inquiry-config.js')data.body=Buffer.from('window.clInquiryConfig=Object.freeze('+JSON.stringify({enabled:true,provider:'qa-fixture',endpoint:fixtureEndpoint,allowedOrigin:new URL(fixtureEndpoint).origin,contract:'inquiry-json-v1',verificationStatus:'verified',...config})+');');
      return route.fulfill({status:200,...data});
     }catch{return route.fulfill({status:404,body:'Not found'});}
   }
   if(/(^|\.)(googletagmanager\.com|google-analytics\.com)$/.test(url.hostname)){google.push(req.url());return route.fulfill({status:200,contentType:'text/javascript',body:'/* intercepted; no Google code */'});}
   unexpected.push(req.url());return route.abort();
 });
 const page=await ctx.newPage();
 return {ctx,page,sent,google,unexpected};
}
const events=page=>page.evaluate(()=>Array.from(window.dataLayer||[],x=>Array.from(x)).filter(x=>x[0]==='event'));
async function fill(page){
 await page.locator('#full-name').fill('QA Sentinel Person');
 await page.locator('#contact-email').fill('gate26-test@example.invalid');
 await page.locator('#company').fill('QA Sentinel Company');
 await page.locator('#website').fill('https://example.invalid/private-sentinel?token=fake');
 await page.locator('#inquiry-category').selectOption('seo-services');
 await page.locator('#inquiry-message').fill('QA_SENTINEL_MESSAGE <img src=x onerror=window.injected=true>');
}
const routes=['/services/','/fr/services/','/contact/','/fr/contact/'];
try{
 for(const route of routes)for(const width of [320,375,768,1440])await test('responsive '+route+' '+width,async()=>{
  const ctx=await local(width),page=await ctx.newPage(),consoleErrors=[];
  page.on('pageerror',e=>consoleErrors.push(String(e)));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
  await page.goto(server.origin+route,{waitUntil:'load'});
  const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,external:performance.getEntriesByType('resource').filter(x=>new URL(x.name).origin!==location.origin).map(x=>x.name)}));
  assert.equal(layout.overflow,false);assert.deepEqual(consoleErrors,[]);assert.deepEqual(layout.external,[]);
  const prefix=path.join(out,'screenshots',route.replaceAll('/','_')+width);
  if(width===375||width===1440){await page.screenshot({path:prefix+'-top.png'});await page.locator(route.includes('services')?'.service-offers':'#contact-inquiry').screenshot({path:prefix+'-detail.png'});}
  if(width===375||width===1440){
    const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
    await fs.writeFile(prefix+'-axe.json',JSON.stringify({violations:axe.violations,incomplete:axe.incomplete},null,2));
    assert.deepEqual(axe.violations.map(v=>({id:v.id,nodes:v.nodes.length})),[]);
  }
  await page.keyboard.press('Tab');assert.equal(await page.locator(':focus').getAttribute('class'),'skip');await page.keyboard.press('Enter');assert.equal(await page.locator(':focus').getAttribute('id'),'main');
  if(width<769){await page.locator('[data-menu-toggle]').click();assert.equal(await page.locator('[data-menu-toggle]').getAttribute('aria-expanded'),'true');await page.keyboard.press('Escape');assert.equal(await page.locator('[data-menu-toggle]').getAttribute('aria-expanded'),'false');}
  if(route.includes('services')){await page.locator('.service-detail summary').first().focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.service-detail').first().getAttribute('open'),'');}
  await ctx.close();return layout;
 });
 await test('consent banner mobile and refusal',async()=>{
   const ctx=await local(320,true,null),page=await ctx.newPage();await page.goto(server.origin+'/fr/contact/');
   assert.equal(await page.locator('#consent-banner').isVisible(),true);await page.screenshot({path:path.join(out,'screenshots/fr-contact-320-consent.png')});
   await page.locator('[data-consent-reject]').first().click();assert.equal(await page.locator('#consent-banner').isVisible(),false);await ctx.close();return {};
 });
 for(const route of ['/contact/','/fr/contact/']){
  await test('successful submission and duplicate guard '+route,async()=>{
   const s=await simulation();await s.page.goto('https://carlleger.github.io'+route+'?service=technical-seo-audit');
   assert.equal(await s.page.locator('#requested-service').inputValue(),'technical-seo-audit');await fill(s.page);
   const startEvents=await events(s.page);assert.equal(startEvents.filter(x=>x[1]==='form_start').length,1);
   await s.page.locator('form button[type=submit]').click();
   assert.equal(await s.page.locator('form').getAttribute('aria-busy'),'true');assert.equal(await s.page.locator('form button[type=submit]').isDisabled(),true);
   await s.page.locator('form').evaluate(f=>{f.requestSubmit();f.requestSubmit();});
   await s.page.waitForFunction(()=>document.querySelector('#inquiry-status').textContent.includes(document.documentElement.lang.startsWith('fr')?'transmise':'has been sent'));
   const e=await events(s.page);assert.equal(s.sent.length,1);assert.equal(e.filter(x=>x[1]==='contact_form_submit_attempt').length,1);assert.equal(e.filter(x=>x[1]==='generate_lead').length,1);
   assert.equal(await s.page.locator(':focus').getAttribute('id'),'inquiry-status');assert.equal(await s.page.locator('#full-name').inputValue(),'');
   assert.equal(s.sent[0].method,'POST');assert.equal(new URL(s.sent[0].url).search,'');assert.equal(s.sent[0].headers.referer,'https://carlleger.github.io/');
   const body=JSON.parse(s.sent[0].body);assert.equal(body.language,route.startsWith('/fr')?'fr-CA':'en-CA');assert.equal(body.service,'technical-seo-audit');
   assert.deepEqual(Object.keys(body).sort(),['_gotcha','company','email','inquiry_category','language','message','name','service','website'].sort());
   assert.equal(s.sent[0].headers['content-type'],'application/json');assert.equal(s.sent[0].headers.cookie,undefined);
   const serialized=JSON.stringify(e);for(const pii of ['QA Sentinel','gate26-test@','private-sentinel','QA_SENTINEL_MESSAGE','example.invalid'])assert.equal(serialized.includes(pii),false);
   assert.deepEqual(s.unexpected,[]);await fs.writeFile(path.join(out,route.startsWith('/fr')?'events-fr.json':'events-en.json'),JSON.stringify(e,null,2));
   await s.ctx.close();return {mockedPosts:s.sent.length,events:e.map(x=>x[1])};
  });
  await test('missing required fields and invalid email '+route,async()=>{
   const s=await simulation();await s.page.goto('https://carlleger.github.io'+route);await s.page.locator('form button[type=submit]').click();
   assert.equal(s.sent.length,0);assert.equal(await s.page.locator('[aria-invalid=true]').count(),4);assert.equal(await s.page.locator(':focus').getAttribute('id'),'full-name');
   await fill(s.page);await s.page.locator('#contact-email').fill('not-an-email');await s.page.locator('form button[type=submit]').click();
   assert.equal(s.sent.length,0);assert.equal(await s.page.locator('#contact-email').getAttribute('aria-invalid'),'true');assert.equal(await s.page.locator('#contact-email-error').count(),1);
   assert.equal((await events(s.page)).some(x=>x[1]==='generate_lead'),false);await s.ctx.close();return {};
  });
  for(const response of ['400','429','500','network','malformed','false'])await test('recoverable '+response+' '+route,async()=>{
   const s=await simulation({response});await s.page.goto('https://carlleger.github.io'+route);await fill(s.page);await s.page.locator('form button[type=submit]').click();
   await s.page.waitForFunction(()=>!document.querySelector('form').hasAttribute('aria-busy'));
   assert.equal(await s.page.locator('form button[type=submit]').isDisabled(),false);assert.equal(await s.page.locator('#full-name').inputValue(),'QA Sentinel Person');
   const e=await events(s.page);assert.equal(e.filter(x=>x[1]==='contact_form_error').length,1);assert.equal(e.filter(x=>x[1]==='generate_lead').length,0);assert.equal(await s.page.evaluate(()=>!!window.injected),false);
   assert.equal(await s.page.locator('#inquiry-status').getAttribute('role'),'status');await s.ctx.close();return {mockedPosts:s.sent.length};
  });
  for(const javascript of [true,false])await test('inactive form and email/LinkedIn fallback '+route+' JavaScript='+javascript,async()=>{
   const s=await simulation({javascript,configured:false});await s.page.goto('https://carlleger.github.io'+route+'?service=technical-seo-audit');
   assert.equal(await s.page.locator('form button[type=submit]').isDisabled(),true);assert.equal(await s.page.locator('#full-name').isDisabled(),true);
   assert.equal(await s.page.locator('form').getAttribute('action'),null);
   assert(await s.page.locator('a[href="mailto:carlleger.dev@gmail.com"]').count()>0);assert(await s.page.locator('a[href="https://www.linkedin.com/in/carlleger/"]').count()>0);
   if(javascript){await s.page.locator('form').evaluate(f=>f.requestSubmit());assert.equal((await events(s.page)).some(x=>['form_start','contact_form_submit_attempt','generate_lead'].includes(x[1])),false);}
   assert.equal(s.sent.length,0);assert.deepEqual(s.unexpected,[]);await s.ctx.close();return {mockedPosts:0};
  });
 }
 await test('service allowlist, invalid and repeated parameters',async()=>{
  const s=await simulation({consent:false});const ids=['seo-consultation','express-seo-diagnostic','technical-seo-audit','core-web-vitals','seo-architecture','wordpress-optimization','woocommerce-optimization','analytics-configuration','website-development','affiliate-architecture','custom-consulting','digital-growth'];
  for(const route of ['/contact/','/fr/contact/']){
   for(const id of ids){await s.page.goto('https://carlleger.github.io'+route+'?service='+id);assert.equal(await s.page.locator('#requested-service').inputValue(),id);assert.equal(await s.page.locator('#inquiry-category').inputValue(),'seo-services');}
   for(const query of ['%3Cscript%3Ealert(1)%3C/script%3E','unknown','technical-seo-audit&service=seo-consultation']){await s.page.goto('https://carlleger.github.io'+route+'?service='+query);assert.equal(await s.page.locator('#requested-service').inputValue(),'');}
  }
  assert.equal(s.sent.length,0);await s.ctx.close();return {validCases:24,invalidCases:6};
 });
 await test('consent denied produces no Google event, including successful submission',async()=>{
  const s=await simulation({consent:false});await s.page.goto('https://carlleger.github.io/contact/');await fill(s.page);await s.page.locator('form button[type=submit]').click();await s.page.waitForFunction(()=>document.querySelector('#inquiry-status').textContent.includes('has been sent'));
  assert.deepEqual(await events(s.page),[]);assert.deepEqual(s.google,[]);await s.ctx.close();return {};
 });
 await test('consent granted later and safe event parameter filtering',async()=>{
  const s=await simulation({consent:null});await s.page.goto('https://carlleger.github.io/contact/');assert.equal(s.google.length,0);await s.page.locator('[data-consent-accept]').first().click();
  await s.page.evaluate(()=>window.clTrackLeadEvent('contact_form_error',{form_id:'contact-inquiry',service_id:'PII_SENTINEL',inquiry_category:'email@example.invalid',error_type:'message',email:'never transmit'}));
  const e=await events(s.page);assert.equal(e[0][2].service_id,'unspecified');assert.equal(e[0][2].inquiry_category,'unspecified');assert.equal(e[0][2].error_type,'unexpected_response');assert.equal(e[0][2].email,undefined);assert.equal(s.google.length,1);await s.ctx.close();return {};
 });
 await test('service/contact CTAs do not duplicate or track language navigation',async()=>{
  const s=await simulation();await s.page.goto('https://carlleger.github.io/services/');
  await s.page.locator('[data-service-cta="technical-seo-audit"]').first().click();await s.page.waitForURL('**/contact/?service=technical-seo-audit');
  // Navigation resets the dataLayer, so inspect outgoing click in an unload-safe copy first in a separate page.
  await s.page.goto('https://carlleger.github.io/services/');await s.page.evaluate(()=>{window.__clicks=[];const push=window.dataLayer.push.bind(window.dataLayer);window.dataLayer.push=(...items)=>{window.__clicks.push(...items.map(x=>Array.from(x)));return push(...items);};});
  await s.page.route('https://carlleger.github.io/contact/**',r=>r.abort());
  await s.page.locator('[data-service-cta="technical-seo-audit"]').first().click({modifiers:['Control']});
  const e=await s.page.evaluate(()=>window.__clicks.filter(x=>x[0]==='event'));assert.equal(e.filter(x=>x[1]==='service_cta_click').length,1);assert.equal(e.some(x=>x[1]==='contact_cta_click'),false);
  await s.ctx.close();return {};
 });
 for(const [label,config] of Object.entries({unverified:{verificationStatus:'unverified'},disabled:{enabled:false},missing:{endpoint:null},http:{endpoint:'http://steaforms.example.invalid/inquiries',allowedOrigin:'http://steaforms.example.invalid'},wrongOrigin:{allowedOrigin:'https://other.example.invalid'},credentials:{endpoint:'https://user:secret@steaforms.example.invalid/inquiries'},query:{endpoint:fixtureEndpoint+'?key=never'},fragment:{endpoint:fixtureEndpoint+'#never'},contract:{contract:'unknown'}}))await test('invalid configuration fails closed: '+label,async()=>{
  const s=await simulation({config});await s.page.goto('https://carlleger.github.io/contact/');assert.equal(await s.page.locator('form button[type=submit]').isDisabled(),true);
  assert.equal(await s.page.locator('#full-name').isDisabled(),true);await s.page.locator('form').evaluate(f=>f.requestSubmit());assert.equal(s.sent.length,0);assert.deepEqual(s.unexpected,[]);await s.ctx.close();return {};
 });
 await test('honeypot and tampered service never submit',async()=>{
  const s=await simulation();await s.page.goto('https://carlleger.github.io/contact/');await fill(s.page);
  await s.page.locator('#requested-service').evaluate(el=>{el.add(new Option('Unknown','unknown'));el.value='unknown';});
  await s.page.locator('form button[type=submit]').click();assert.equal(s.sent.length,0);assert.equal(await s.page.locator('#requested-service').getAttribute('aria-invalid'),'true');
  await s.page.locator('#requested-service').selectOption('technical-seo-audit');await s.page.locator('[name=_gotcha]').evaluate(el=>el.value='robot');
  await s.page.locator('form button[type=submit]').click();assert.equal(s.sent.length,0);assert.equal((await events(s.page)).some(x=>x[1]==='generate_lead'),false);await s.ctx.close();return {};
 });
 await test('language switch drops parameters and preserves canonical',async()=>{
  const ctx=await local(),p=await ctx.newPage();await p.goto(server.origin+'/contact/?service=technical-seo-audit');await p.locator('[data-language-selector] summary').click();await p.locator('[data-language-selector] a[lang="fr-CA"]').click();await p.waitForURL('**/fr/contact/');assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),'https://carlleger.github.io/fr/contact/');await ctx.close();return {};
 });
}finally{
 await browser.close();await server.close();
 await fs.writeFile(path.join(out,'browser-results.json'),JSON.stringify({root,protocol:'Isolated Chrome; every external request intercepted. Reserved .invalid API fixture injected only by QA, Google mocked. Production configuration stays disabled. Automated axe checks plus keyboard smoke tests; not full manual WCAG or actual backend/GA4 reception.',rows,errors},null,2));
}
console.log(JSON.stringify({passed:rows.length,failed:errors.length,errors}));if(errors.length)process.exitCode=1;
