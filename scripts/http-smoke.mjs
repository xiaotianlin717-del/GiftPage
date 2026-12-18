import assert from "node:assert/strict";
import sharp from "sharp";
import {spawn} from "node:child_process";
import {mkdtemp, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
const dir=await mkdtemp(path.join(tmpdir(),"giftpage-http-"));
const base="http://127.0.0.1:32181";
const child=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port","32181"],{env:{...process.env,GIFTPAGE_REPOSITORY:"local",GIFTPAGE_DATA_DIR:dir,GIFT_SESSION_SECRET:"",APP_URL:base,NEXT_PUBLIC_APP_URL:base},stdio:"inherit"});
let n=0;const cookies={};
async function r(w,p,s,m="GET",body,extra={}){const headers={Origin:base,...extra};if(cookies[w])headers.Cookie=cookies[w];if(body&&!(body instanceof FormData)&&typeof body!=="string"){headers["Content-Type"]="application/json";body=JSON.stringify(body)}const res=await fetch(base+p,{method:m,headers,body});if(res.headers.get("set-cookie"))cookies[w]=res.headers.get("set-cookie").split(";")[0];assert.equal(res.status,s,m+" "+p);console.log("PASS",++n,m,p.replace(/[A-Za-z0-9_-]{20,}/g,"[id]"),s);return res}
const d=async(p)=>(await(await p).json()).data;
try{
 for(let i=0;i<60;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,500));}
 await r("a","/",200);await r("a","/dashboard",200);await r("a","/api/session",200);await r("b","/api/session",200);await r("x","/api/gifts",401);await r("a","/api/gifts",400,"POST",{templateId:"bogus"});await r("a","/api/gifts",403,"POST",{templateId:"birthday"},{Origin:"https://example.invalid"});await r("a","/api/gifts",413,"POST","x".repeat(33000),{"Content-Type":"application/json"});await r("a","/api/gifts",400,"POST","{",{"Content-Type":"application/json"});
 let g=(await d(r("a","/api/gifts",201,"POST",{templateId:"birthday"}))).gift,p="/api/gifts/"+g.id;await r("a","/editor/"+g.id,200);await r("b",p,404);
 function form(bytes,mime){const f=new FormData();f.set("giftId",g.id);f.set("file",new Blob([bytes],{type:mime}),"test."+mime.split("/")[1]);return f}
 await r("a","/api/assets/upload",415,"POST",form("bad","image/png"));await r("a","/api/assets/upload",413,"POST",form(Buffer.alloc(11*1024*1024),"image/png"));await r("a","/api/assets/upload",400,"POST","bad",{"Content-Type":"text/plain"});
 let ap,aid;for(const fmt of ["png","jpeg","webp"]){const bytes=await sharp({create:{width:32,height:24,channels:3,background:"pink"}}).toFormat(fmt).toBuffer();const a=(await d(r("a","/api/assets/upload",201,"POST",form(bytes,"image/"+fmt)))).asset;assert.equal(a.mimeType,"image/webp");aid=a.id;ap="/api/assets/"+aid;await r("a",ap,200);await r("x",ap,404)}
 g=(await d(r("a",p,200))).gift;const content={...g.content,message:"测试祝福",photoIds:[aid]};g=(await d(r("a",p+"/save",200,"POST",{content,expectedVersion:g.version}))).gift;
 await r("a",p+"/save",409,"POST",{content,expectedVersion:g.version-1});
 const pub=await d(r("a",p+"/publish",200,"POST")),sp="/api/share/"+pub.slug;assert((await(await r("x",sp,200)).text()).includes("测试祝福"));await r("x","/g/"+pub.slug,200);assert.equal((await r("x",sp+"/qrcode",200)).headers.get("content-type"),"image/png");await r("x",ap,200);await r("a",ap,409,"DELETE");
 g=(await d(r("a",p,200))).gift;content.message="新文案";await r("a",p+"/save",200,"POST",{content,expectedVersion:g.version});assert((await(await r("x",sp,200)).text()).includes("测试祝福"));const pub2=await d(r("a",p+"/publish",200,"POST"));await r("x",sp,404);const sp2="/api/share/"+pub2.slug;assert((await(await r("x",sp2,200)).text()).includes("新文案"));await r("a",p+"/unpublish",200,"POST");await r("x",sp2,404);await r("x",ap,404);await r("a",ap,200,"DELETE");await r("a",ap,404);await r("a",p,200,"DELETE");await r("a",p,404);console.log("TOTAL",n);
}finally{child.kill();await new Promise(resolve=>child.once("exit",resolve));await rm(dir,{recursive:true,force:true})}
