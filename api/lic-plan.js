const ALLOWED=new Set(["licindia.in","www.licindia.in","web.licindia.in"]);
const pdfParse=require("pdf-parse");
function decode(s){return String(s||"").replace(/&amp;/gi,"&").replace(/&nbsp;/gi," ").replace(/&quot;/gi,'"').replace(/&#39;|&#x27;/gi,"'").replace(/&rsquo;/gi,"’").replace(/&ndash;/gi,"–").replace(/&mdash;/gi,"—").replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(Number(n)));}
function strip(s){return decode(String(s||"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim());}
function linksIn(html){
 const out=[],re=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(html))){const h=m[1].match(/\bhref=["']([^"']+)["']/i);if(!h)continue;const label=strip(m[2]);if(!label)continue;
  try{const u=new URL(decode(h[1]),"https://licindia.in");if(ALLOWED.has(u.hostname))out.push({label,url:u.href});}catch{}
 }return out;
}
function matchNum(text,patterns){for(const re of patterns){const m=text.match(re);if(m)return m[1].replace(/\s+/g," ").trim();}return "";}
function factsFrom(text){
 const t=text.replace(/\u00ad/g,"");
 const minAge=matchNum(t,[/Minimum\s+Age\s+at\s+Entry\s*[:\-]?\s*\[?\s*(\d{1,2})\s*\]?\s*years?/i,/Minimum\s+age\s+at\s+entry[^.\n]{0,60}?(\d{1,2})\s*years?/i]);
 const maxAge=matchNum(t,[/Maximum\s+Age\s+at\s+Entry\s*[:\-]?\s*\[?\s*(\d{1,2})\s*\]?\s*years?/i,/Maximum\s+age\s+at\s+entry[^.\n]{0,60}?(\d{1,2})\s*years?/i]);
 const minMat=matchNum(t,[/Minimum\s+Age\s+at\s+Maturity\s*[:\-]?\s*\[?\s*(\d{1,2})\s*\]?\s*years?/i,/Minimum\s+age\s+at\s+maturity[^.\n]{0,60}?(\d{1,2})\s*years?/i]);
 const maxMat=matchNum(t,[/Maximum\s+Age\s+at\s+Maturity\s*[:\-]?\s*\[?\s*(\d{1,2})\s*\]?\s*years?/i,/Maximum\s+age\s+at\s+maturity[^.\n]{0,60}?(\d{1,2})\s*years?/i]);
 const minTerm=matchNum(t,[/Minimum\s+Policy\s+Term\s*[:\-]?\s*(\d{1,2})\s*years?/i,/Minimum\s+policy\s+term[^.\n]{0,100}?(\d{1,2})\s*years?/i]);
 const maxTerm=matchNum(t,[/Maximum\s+Policy\s+Term[\s\S]{0,180}?(\d{1,2})\s*years?/i,/Maximum\s+policy\s+term[^.\n]{0,100}?(\d{1,2})\s*years?/i]);
 const minSA=matchNum(t,[/Minimum\s+(?:Basic\s+)?Sum\s+Assured\s*[:\-]?\s*(?:Rs\.?|₹)?\s*([\d,]+(?:\s*(?:Lakh|Crore))?)/i]);
 const maxSA=matchNum(t,[/Maximum\s+(?:Basic\s+)?Sum\s+Assured\s*[:\-]?\s*(?:Rs\.?|₹)?\s*([\d,]+(?:\s*(?:Lakh|Crore))?)/i]);
 const ppt=matchNum(t,[/(?:Premium\s+Payment\s+Term|Premium\s+Paying\s+Term)\s*[:\-]?\s*([\s\S]{0,230}?)(?:\n\s*[a-z]\)|\n\s*\d+[.)]|\.\s*(?:Minimum|Maximum|The|In case))/i]);
 const term=(minTerm||maxTerm)?(minTerm?"Min "+minTerm+" years":"")+(minTerm&&maxTerm?" · ":"")+(maxTerm?"Max "+maxTerm+" years":""):"";
 const entry=(minAge||maxAge)?(minAge||"—")+"–"+(maxAge||"—")+" years":"";
 const maturity=(minMat||maxMat)?(minMat||"—")+"–"+(maxMat||"—")+" years":"";
 const assured=(minSA||maxSA)?(minSA?"Min "+minSA:"")+(minSA&&maxSA?" · ":"")+(maxSA?"Max "+maxSA:""):"";
 return {entryAge:entry,maturityAge:maturity,policyTerm:term,premiumPayingTerm:ppt?ppt.slice(0,200).replace(/[;, ]+$/,""):"",sumAssured:assured};
}
function section(text,heading,stops,max=540){
 const m=new RegExp(heading,"i").exec(text);if(!m)return "";
 let rest=text.slice(m.index+m[0].length),end=rest.length;
 for(const stop of stops){const x=stop.exec(rest);if(x&&x.index>0)end=Math.min(end,x.index);}
 return rest.slice(0,end).replace(/\s+/g," ").trim().slice(0,max);
}
function featuresFrom(text){
 const m=/(?:salient\s+features|key\s+features)\s*:?/i.exec(text);if(!m)return [];
 let rest=text.slice(m.index+m[0].length);const stop=/(?:eligibility\s+conditions|eligibility\s+criteria|benefits\s*:|policy\s+term\s+and\s+premium)/i.exec(rest);if(stop)rest=rest.slice(0,stop.index);
 return rest.split(/(?:\n|•|▪|●)+/).map(x=>x.replace(/^\s*[-*]\s*/,"").replace(/\s+/g," ").trim()).filter(x=>x.length>28&&x.length<260).slice(0,7);
}
async function parsePdf(url){
 if(!url)return {text:"",pages:null,error:"No brochure is linked on the product page."};
 const r=await fetch(url,{headers:{"User-Agent":"Mozilla/5.0 (compatible; 1313LICAdvisor/1.0)","Accept":"application/pdf,*/*"},signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw new Error("LIC document returned HTTP "+r.status);
 const b=await r.arrayBuffer();if(b.byteLength>18*1024*1024)throw new Error("The LIC document is too large to read here.");
 const d=await pdfParse(Buffer.from(b),{max:12});return {text:d.text||"",pages:d.numpages||null,error:""};
}
module.exports=async function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed"});}
 res.setHeader("Cache-Control","public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
 try{
  const rawDocument=String((req.query&&req.query.document)||"");
  if(rawDocument){
   let documentUrl;
   try{documentUrl=new URL(rawDocument);}catch{return res.status(400).json({error:"A valid LIC document URL is required."});}
   if(!ALLOWED.has(documentUrl.hostname)||!(/\.pdf$/i.test(documentUrl.pathname)||/\/documents\//i.test(documentUrl.pathname))){
    return res.status(400).json({error:"Only official LIC PDF documents can be read."});
   }
   const pdf=await parsePdf(documentUrl.href);
   const t=pdf.text||"";
   const benefits={
    deathBenefit:section(t,"Death\\s+Benefit\\s*:",[/Maturity\s+Benefit\s*:/i,/Survival\s+Benefit\s*:/i,/Options\s+Available/i,/Payment\s+of\s+Premiums/i]),
    maturityBenefit:section(t,"Maturity\\s+Benefit\\s*:",[/Survival\s+Benefit\s*:/i,/Options\s+Available/i,/Payment\s+of\s+Premiums/i,/Grace\s+Period/i]),
    survivalBenefit:section(t,"Survival\\s+Benefit\\s*:",[/Options\s+Available/i,/Payment\s+of\s+Premiums/i,/Grace\s+Period/i])
   };
   const name=String((req.query&&req.query.name)||"LIC plan").slice(0,180);
   const planType=(t.match(/\((A\s+(?:Non[- ]Par|Par|Linked|Non-Linked)[^)]+Plan)\)/i)||[])[1]||"";
   return res.status(200).json({
    product:{name,planType},productUrl:"",pageUpdated:"",fetchedAt:new Date().toISOString(),
    facts:factsFrom(t),features:featuresFrom(t),benefits,
    documents:{brochure:documentUrl.href},
    pdf:{read:!!t,pages:pdf.pages,error:pdf.error||"",source:"sales brochure"}
   });
  }
  const raw=String((req.query&&req.query.path)||"");
  let url;try{url=new URL(raw,"https://licindia.in");}catch{return res.status(400).json({error:"A valid LIC product path is required."});}
  if(!ALLOWED.has(url.hostname)||!/^\/(?:en\/)?web\/guest\/lic-/i.test(url.pathname))return res.status(400).json({error:"Invalid official LIC product path."});
  const page=await fetch(url.href,{headers:{"User-Agent":"Mozilla/5.0 (compatible; 1313LICAdvisor/1.0; +https://1313advisor.vercel.app)","Accept":"text/html"},signal:AbortSignal.timeout(12000)});
  if(!page.ok)return res.status(502).json({error:"LIC product page returned HTTP "+page.status});
  const html=await page.text(),links=linksIn(html);
  const brochures=links.filter(x=>/sales\s+brochure|brochure/i.test(x.label));
  const policies=links.filter(x=>/policy\s+document/i.test(x.label));
  const cisList=links.filter(x=>/\bCIS\b|customer\s+information\s+sheet/i.test(x.label));
  const brochure=brochures[brochures.length-1]||null,policy=policies[policies.length-1]||null,cis=cisList[cisList.length-1]||null;
  const pageUpdated=strip((html.match(/Page\s+Last\s+Update\s+Date\s*:?\s*([^<\r\n]+)/i)||[])[1]||"");
  let pdf={text:"",pages:null,error:""};
  try{pdf=await parsePdf(brochure&&brochure.url);}catch(e){pdf.error=String(e.message||e);}
  if(!pdf.text&&policy){try{pdf=await parsePdf(policy.url);}catch(e){if(!pdf.error)pdf.error=String(e.message||e);}}
  const t=pdf.text||"";
  const benefits={
   deathBenefit:section(t,"Death\\s+Benefit\\s*:",[/Maturity\s+Benefit\s*:/i,/Survival\s+Benefit\s*:/i,/Options\s+Available/i,/Payment\s+of\s+Premiums/i]),
   maturityBenefit:section(t,"Maturity\\s+Benefit\\s*:",[/Survival\s+Benefit\s*:/i,/Options\s+Available/i,/Payment\s+of\s+Premiums/i,/Grace\s+Period/i]),
   survivalBenefit:section(t,"Survival\\s+Benefit\\s*:",[/Options\s+Available/i,/Payment\s+of\s+Premiums/i,/Grace\s+Period/i])
  };
  const title=strip((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||"LIC plan");
  const planType=(t.match(/\((A\s+(?:Non[- ]Par|Par|Linked|Non-Linked)[^)]+Plan)\)/i)||[])[1]||"";
  return res.status(200).json({
   product:{name:title.replace(/\s*\|\s*Official website.*$/i,"").trim(),planType},
   productUrl:url.href,pageUpdated,fetchedAt:new Date().toISOString(),facts:factsFrom(t),
   features:featuresFrom(t),benefits,
   documents:{brochure:brochure&&brochure.url,policy:policy&&policy.url,cis:cis&&cis.url},
   pdf:{read:!!t,pages:pdf.pages,error:pdf.error||"",source:brochure?"sales brochure":policy?"policy document":"none"}
  });
 }catch(e){return res.status(502).json({error:"Could not read the latest official LIC plan details.",detail:String(e.message||e)});}
};
module.exports.config={maxDuration:30};