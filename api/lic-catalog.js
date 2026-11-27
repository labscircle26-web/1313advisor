const LIC = "https://licindia.in";
const LIVE_LIC = "https://web.licindia.in";
const ALLOWED = new Set(["licindia.in","www.licindia.in","web.licindia.in"]);
const CATEGORY_PAGES = [
 {key:"endowment",name:"Endowment Plans",path:"/en/web/guest/endowment-plans",base:LIVE_LIC},
 {key:"whole",name:"Whole Life Plans",path:"/en/web/guest/whole-life-plans",base:LIVE_LIC},
 {key:"moneyback",name:"Money Back Plans",path:"/en/web/guest/money-back-plans",base:LIVE_LIC},
 {key:"term",name:"Term Assurance Plans",path:"/en/web/guest/term-assurance-plans",base:LIVE_LIC},
 {key:"pension",name:"Pension Plans",path:"/en/web/guest/pension-plan",base:LIVE_LIC},
 {key:"unit",name:"Unit Linked Plans",path:"/en/web/guest/unit-linked-plans",base:LIVE_LIC},
 {key:"micro",name:"Micro Insurance Plans",path:"/en/web/guest/micro-insurance-plans",base:LIVE_LIC},
 {key:"health",name:"Health Insurance Plans",path:"/en/web/guest/health-insurance-plans",base:LIVE_LIC},
 {key:"gift",name:"GIFT City Plans",path:"/en/web/guest/gift-city-plans",base:LIVE_LIC}
];
function decode(s){return String(s||"").replace(/&amp;/gi,"&").replace(/&nbsp;/gi," ").replace(/&quot;/gi,'"').replace(/&#39;|&#x27;/gi,"'").replace(/&rsquo;/gi,"’").replace(/&ndash;/gi,"–").replace(/&mdash;/gi,"—").replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(Number(n)));}
function textOf(s){return decode(String(s||"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim());}
function parsePage(html,cat){
 const products=[],rows=html.match(/<tr\b[\s\S]*?<\/tr>/gi)||[];
 const updated=(html.match(/Page\s+Last\s+Update\s+Date\s*:?\s*([^<\r\n]+)/i)||[])[1]||"";
 for(const row of rows){
  const cells=[...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(m=>textOf(m[1]));
  if(cells.length<2)continue;
  const a=row.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
  if(!a)continue;
  const name=textOf(a[2]),path=decode(a[1]).trim();
  const rawPlanNo=cells.slice(1).find(x=>/^\d{3,4}$/.test(x))||cells.find(x=>/^[-—]$/.test(x))||"—";
  const planNo=rawPlanNo==="-"?"—":rawPlanNo;
  const uin=cells.find(x=>/^(?:512[NL]\w+|IIOLIC\w+)/i.test(x))||"";
  if(!name||!(/^\d{3,4}$/.test(planNo)||planNo==="—")||! /^(?:512[NL]\w+|IIOLIC\w+)/i.test(uin))continue;
  try{
   const u=new URL(path,cat.base||LIC);if(!ALLOWED.has(u.hostname))continue;
   products.push({id:uin.replace(/[^A-Za-z0-9]/g,"")+"-"+planNo,name,planNo,uin,category:cat.name,categoryKey:cat.key,productPath:u.href,productUrl:u.href});
  }catch{}
 }
 return {category:cat.name,key:cat.key,lastUpdated:textOf(updated),sourceUrl:new URL(cat.path,cat.base||LIC).href,products};
}
module.exports=async function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed"});}
 res.setHeader("Cache-Control",req.query&&req.query.refresh==="1"?"no-store":"public, max-age=0, s-maxage=900, stale-while-revalidate=86400");
 try{
  const settled=await Promise.allSettled(CATEGORY_PAGES.map(async c=>{
   const r=await fetch(new URL(c.path,c.base||LIC).href,{headers:{"User-Agent":"Mozilla/5.0 (compatible; 1313LICAdvisor/1.0; +https://1313advisor.vercel.app)","Accept":"text/html"},signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw new Error(c.name+" returned HTTP "+r.status);
   return parsePage(await r.text(),c);
  }));
  const pages=settled.filter(x=>x.status==="fulfilled").map(x=>x.value);
  const failed=settled.filter(x=>x.status==="rejected").map(x=>String(x.reason&&x.reason.message||"A category could not be loaded."));
  if(!pages.length)throw new Error(failed.join("; ")||"No LIC category pages could be loaded.");
  const merged=new Map();
  for(const page of pages)for(const p of page.products){
   const old=merged.get(p.uin);
   if(old){if(!old.categories.includes(p.category))old.categories.push(p.category);if(!old.categoryKeys.includes(p.categoryKey))old.categoryKeys.push(p.categoryKey);}
   else merged.set(p.uin,{...p,categories:[p.category],categoryKeys:[p.categoryKey]});
  }
  const products=[...merged.values()].sort((a,b)=>a.name.localeCompare(b.name));
  if(!products.length)throw new Error("No products parsed from LIC category pages.");
  return res.status(200).json({fetchedAt:new Date().toISOString(),sourceUrl:LIC+"/web/guest/products",partial:failed.length>0||pages.some(p=>!p.products.length),warnings:failed,sourcePages:pages.map(p=>({category:p.category,lastUpdated:p.lastUpdated,sourceUrl:p.sourceUrl,count:p.products.length})),products});
 }catch(e){return res.status(502).json({error:"Could not read the official LIC catalogue.",detail:String(e.message||e)});}
};