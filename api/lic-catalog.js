const LIC = "https://web.licindia.in";
const ALLOWED = new Set(["licindia.in", "www.licindia.in", "web.licindia.in"]);
const UA = "Mozilla/5.0 (compatible; 1313LICAdvisor/2.0; +https://1313advisor.vercel.app)";

// LIC changes its category URLs occasionally. These are resilient fallback seeds;
// the official sitemap is also scanned on every refresh for newly added sections.
const FALLBACK_CATEGORIES = [
  { key: "endowment", name: "Endowment Plans", path: "/web/guest/endowment-plans" },
  { key: "whole", name: "Whole Life Plans", path: "/web/guest/whole-life-plans" },
  { key: "moneyback", name: "Money Back Plans", path: "/web/guest/money-back-plans" },
  { key: "term", name: "Term Assurance Plans", path: "/web/guest/term-assurance-plans" },
  { key: "rider", name: "Riders", path: "/web/guest/riders" },
  { key: "pension", name: "Pension Plans", path: "/web/guest/pension-plan" },
  { key: "unit", name: "Unit Linked Plans", path: "/web/guest/unit-linked-plans" },
  { key: "health", name: "Health Insurance Plans", path: "/health-insurance-plans" },
  { key: "micro", name: "Micro Insurance Plans", path: "/web/guest/micro-insurance-plans" },
  { key: "gift", name: "GIFT City Plans", path: "/web/guest/gift-city-plans" },
  { key: "withdrawn", name: "Withdrawn Individual Plans", path: "/web/guest/withdrawn-plans", status: "withdrawn" },
  { key: "group", name: "Pension & Group Schemes New Products", path: "/pension-group-schemes-new-product", scope: "group" },
  { key: "group-withdrawn", name: "Pension & Group Schemes Withdrawn Products", path: "/pension-group-schemes-withdrawn-products", scope: "group", status: "withdrawn" }
];

function decode(value) {
  return String(value || "")
    .replace(/&amp;/gi, "&").replace(/&nbsp;/gi, " ").replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'").replace(/&rsquo;/gi, "’")
    .replace(/&ndash;/gi, "–").replace(/&mdash;/gi, "—")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}
function textOf(value) {
  return decode(String(value || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
}
function slug(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function trustedUrl(value, base = LIC) {
  try {
    const url = new URL(value, base);
    if (!ALLOWED.has(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}
function categoryFromPath(value, label = "") {
  const url = trustedUrl(value);
  if (!url) return null;
  const path = url.pathname.toLowerCase();
  let known = null;
  if (/pension-group-schemes-withdrawn-products/.test(path)) {
    known = { key: "group-withdrawn", name: "Pension & Group Schemes Withdrawn Products", scope: "group", status: "withdrawn" };
  } else if (/pension-group-schemes-new-product/.test(path)) {
    known = { key: "group", name: "Pension & Group Schemes New Products", scope: "group", status: "active" };
  } else if (/withdrawn-plans/.test(path)) {
    known = { key: "withdrawn", name: "Withdrawn Individual Plans", scope: "individual", status: "withdrawn" };
  } else if (/riders/.test(path)) known = { key: "rider", name: "Riders" };
  else if (/endowment-plans/.test(path)) known = { key: "endowment", name: "Endowment Plans" };
  else if (/whole-life-plans/.test(path)) known = { key: "whole", name: "Whole Life Plans" };
  else if (/money-back-plans/.test(path)) known = { key: "moneyback", name: "Money Back Plans" };
  else if (/term-assurance-plans/.test(path)) known = { key: "term", name: "Term Assurance Plans" };
  else if (/pension-plan/.test(path)) known = { key: "pension", name: "Pension Plans" };
  else if (/unit-linked-plans/.test(path)) known = { key: "unit", name: "Unit Linked Plans" };
  else if (/health-insurance-plans/.test(path)) known = { key: "health", name: "Health Insurance Plans" };
  else if (/micro-insurance-plans/.test(path)) known = { key: "micro", name: "Micro Insurance Plans" };
  else if (/gift-city-plans/.test(path)) known = { key: "gift", name: "GIFT City Plans" };
  else if (/(plans?|riders?|products?|schemes?)/i.test(label) && /\/(?:web\/guest\/)?[^/]*(?:plan|rider|product|scheme)/i.test(path)) {
    known = { key: slug(label) || slug(path.split("/").pop()), name: textOf(label) || "Other LIC Products" };
  }
  if (!known) return null;
  return { ...known, url: url.href, sourceUrl: url.href, scope: known.scope || "individual", status: known.status || "active" };
}
async function fetchText(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": UA, "Accept": "text/html,application/xhtml+xml" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("HTTP " + response.status + " from " + url);
  return response.text();
}
async function discoverCategories() {
  const byKey = new Map();
  for (const item of FALLBACK_CATEGORIES) {
    const url = trustedUrl(item.path);
    byKey.set(item.key, { ...item, url: url.href, sourceUrl: url.href, scope: item.scope || "individual", status: item.status || "active" });
  }
  let sitemapWarning = "";
  try {
    const html = await fetchText(LIC + "/sitemap");
    const links = [...html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
    for (const match of links) {
      const discovered = categoryFromPath(match[1], textOf(match[2]));
      if (!discovered || byKey.has(discovered.key)) continue;
      byKey.set(discovered.key, discovered);
    }
  } catch (error) {
    sitemapWarning = "Official sitemap discovery failed: " + String(error.message || error);
  }
  return { categories: [...byKey.values()], sitemapWarning };
}
function inferProductCategory(name, uin, fallback) {
  if (fallback && fallback !== "withdrawn" && fallback !== "group-withdrawn") return fallback;
  const n = String(name || "").toLowerCase();
  const code = String(uin || "").toUpperCase();
  if (code.startsWith("512B") || /\\brider\\b/.test(n)) return "rider";
  if (code.startsWith("IIOLIC")) return "gift";
  if (code.startsWith("512L")) return "unit";
  if (/health|cancer cover|medical/.test(n)) return "health";
  if (/pension|annuity|akshay|shanti|dhara/.test(n)) return "pension";
  if (/micro|jan suraksha|bhagya lakshmi|jeevan mangal/.test(n)) return "micro";
  if (/term|credit life|saral jeevan bima|bima kavach|jeevan amar|jeevan kiran|jeevan raksha/.test(n)) return "term";
  if (/money back|children.?s money back|jeevan tarun|bima shree/.test(n)) return "moneyback";
  if (/whole life|jeevan umang|jeevan utsav/.test(n)) return "whole";
  return "endowment";
}
function parseTable(tableHtml, category, pageHtml, tableOffset) {
  const rows = tableHtml.match(/<tr\b[\s\S]*?<\/tr>/gi) || [];
  if (!rows.length) return [];
  const splitCells = row => [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(match => match[1]);
  const headerIndex = rows.findIndex(row => /product\s*name/i.test(textOf(row)) && /uin|plan/i.test(textOf(row)));
  const headers = headerIndex >= 0 ? splitCells(rows[headerIndex]).map(textOf) : [];
  const nameIndex = headers.findIndex(value => /product\s*name/i.test(value));
  const planIndex = headers.findIndex(value => /plan\s*no/i.test(value));
  const uinIndex = headers.findIndex(value => /uin/i.test(value));
  const brochureIndex = headers.findIndex(value => /sales\s+brochure|brochure/i.test(value));
  const policyIndex = headers.findIndex(value => /policy\s+document/i.test(value));
  const before = pageHtml.slice(Math.max(0, tableOffset - 2500), tableOffset);
  const periodMatch = before.match(/plans?\s+withdrawn\s+during\s+the\s+financial\s+year\s*([0-9]{4}\s*[-–]\s*[0-9]{2,4})/i)
    || before.match(/withdrawn\s*\(?\s*([0-9]{4})\s*\)?/i);
  const withdrawnPeriod = periodMatch ? periodMatch[1].replace(/\s+/g, "") : "";
  const results = [];

  for (let index = Math.max(0, headerIndex + 1); index < rows.length; index++) {
    const cellsHtml = splitCells(rows[index]);
    const cells = cellsHtml.map(textOf);
    if (cells.length < 2) continue;
    if (/product\s*name/i.test(cells.join(" "))) continue;

    const nameCellIndex = nameIndex >= 0 ? nameIndex : (cells.length > 1 ? 1 : 0);
    const nameHtml = cellsHtml[nameCellIndex] || "";
    let name = textOf(nameHtml);
    if (!name) {
      const nameCandidate = cells.find((value, i) => i > 0 && value && !/^\d{1,4}$/.test(value) && !/^512[A-Z]/i.test(value));
      name = nameCandidate || "";
    }
    name = name.replace(/^\d+\s*/, "").trim();
    if (!name || /^(sr\.?\s*no\.?|serial\s*no\.?|total)$/i.test(name)) continue;

    const rowText = textOf(rows[index]);
    const uinMatch = rowText.match(/\b(?:512[A-Z]{1,2}[A-Z0-9]+|IIOLIC[A-Z0-9]+)\b/i);
    const uin = uinMatch ? uinMatch[0].toUpperCase() : "";
    let planNo = planIndex >= 0 ? String(cells[planIndex] || "").trim() : "";
    if (!planNo || !/^\d{1,4}$/.test(planNo)) {
      planNo = cells.slice(1).find(value => /^\d{2,4}$/.test(value)) || "";
    }
    planNo = /^\d{1,4}$/.test(planNo) ? planNo : "—";
    const nameLink = nameHtml.match(/<a\b[^>]*href\s*=\s*["']([^"']+)["']/i);
    const linkUrl = nameLink ? trustedUrl(decode(nameLink[1]), category.url) : null;
    const productUrl = linkUrl && !/\.pdf(?:$|\?)/i.test(linkUrl.href) && !/\/documents\//i.test(linkUrl.pathname)
      ? linkUrl.href : category.url;
    const cellDocument = index => {
      if (index < 0 || !cellsHtml[index]) return "";
      const match = cellsHtml[index].match(/<a\b[^>]*href\s*=\s*["']([^"']+)["']/i);
      const url = match ? trustedUrl(decode(match[1]), category.url) : null;
      return url ? url.href : "";
    };
    const documents = {
      brochure: cellDocument(brochureIndex),
      policy: cellDocument(policyIndex)
    };
    if (!documents.brochure) delete documents.brochure;
    if (!documents.policy) delete documents.policy;
    if (!uin && planNo === "—" && !nameLink && !Object.keys(documents).length) continue;

    const isWithdrawn = category.status === "withdrawn";
    const categoryKey = category.key === "withdrawn" || category.key === "group-withdrawn"
      ? inferProductCategory(name, uin, category.key)
      : category.key;
    const scope = category.scope || "individual";
    const idSeed = uin || (slug(name) + "-" + planNo);
    results.push({
      id: slug(idSeed + "-" + planNo),
      name, planNo, uin, category: category.name, categoryKey,
      categories: [category.name], categoryKeys: [categoryKey],
      scopes: [scope], scope,
      status: isWithdrawn ? "withdrawn" : "active",
      withdrawnPeriod: isWithdrawn ? withdrawnPeriod : "",
      productUrl, productPath: productUrl, documents,
      sourceUrl: category.url, lastUpdated: ""
    });
  }
  return results;
}
function parsePage(html, category) {
  const updated = (html.match(/Page\s+Last\s+Update\s+Date\s*:?\s*([^<\r\n]+)/i) || [])[1] || "";
  const tables = [...html.matchAll(/<table\b[\s\S]*?<\/table>/gi)];
  const products = [];
  for (const table of tables) {
    products.push(...parseTable(table[0], category, html, table.index || 0));
  }
  return { ...category, lastUpdated: textOf(updated), products };
}
function mergeProducts(pages) {
  const merged = new Map();
  for (const page of pages) {
    for (const product of page.products) {
      const key = product.uin ? "uin:" + product.uin : "name:" + slug(product.name) + ":" + product.planNo + ":" + product.status;
      const old = merged.get(key);
      if (!old) {
        merged.set(key, { ...product, categories: [...product.categories], categoryKeys: [...product.categoryKeys], scopes: [...product.scopes] });
        continue;
      }
      if (!old.categories.includes(product.category)) old.categories.push(product.category);
      for (const value of product.categoryKeys) if (!old.categoryKeys.includes(value)) old.categoryKeys.push(value);
      for (const value of product.scopes) if (!old.scopes.includes(value)) old.scopes.push(value);
      if ((!old.planNo || old.planNo === "—") && product.planNo !== "—") old.planNo = product.planNo;
      if ((!old.productUrl || old.productUrl === old.sourceUrl) && product.productUrl !== product.sourceUrl) {
        old.productUrl = product.productUrl;
        old.productPath = product.productPath;
      }
      if (product.status === "active") {
        old.status = "active";
        old.withdrawnPeriod = "";
      } else if (old.status !== "active" && product.withdrawnPeriod) {
        old.withdrawnPeriod = product.withdrawnPeriod;
      }
      old.documents = old.documents || {};
      for (const [documentType, documentUrl] of Object.entries(product.documents || {})) {
        if (!old.documents[documentType] && documentUrl) old.documents[documentType] = documentUrl;
      }
      if (product.lastUpdated) old.lastUpdated = product.lastUpdated;
    }
  }
  return [...merged.values()].map(product => ({
    ...product,
    categoryKeys: [...new Set(product.categoryKeys)],
    categories: [...new Set(product.categories)],
    scopes: [...new Set(product.scopes)],
    scope: product.scopes.includes("individual") ? "individual" : "group"
  })).sort((a, b) => a.name.localeCompare(b.name));
}
module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const forceRefresh = req.query && req.query.refresh === "1";
  res.setHeader("Cache-Control", forceRefresh ? "no-store" : "public, max-age=0, s-maxage=900, stale-while-revalidate=86400");

  try {
    // Start sitemap discovery and the known category fetches together so a slow
    // sitemap does not add a second full network round-trip to the request time.
    const discoveryPromise = discoverCategories();
    const seedCategories = FALLBACK_CATEGORIES.map(item => {
      const url = trustedUrl(item.path);
      return { ...item, url: url.href, sourceUrl: url.href, scope: item.scope || "individual", status: item.status || "active" };
    });
    const seedResultsPromise = Promise.allSettled(seedCategories.map(async category => {
      const html = await fetchText(category.url);
      return parsePage(html, category);
    }));
    const [discovery, seedSettled] = await Promise.all([discoveryPromise, seedResultsPromise]);
    const knownKeys = new Set(FALLBACK_CATEGORIES.map(item => item.key));
    const extraCategories = discovery.categories.filter(category => !knownKeys.has(category.key));
    const extraSettled = await Promise.allSettled(extraCategories.map(async category => {
      const html = await fetchText(category.url);
      return parsePage(html, category);
    }));
    const categories = [...seedCategories, ...extraCategories];
    const settled = [...seedSettled, ...extraSettled];

    const pages = [];
    const warnings = [];
    if (discovery.sitemapWarning) warnings.push(discovery.sitemapWarning);
    settled.forEach((result, index) => {
      const category = categories[index];
      if (result.status === "fulfilled") {
        const page = result.value;
        pages.push(page);
        if (!page.products.length) warnings.push(category.name + ": no product rows were detected; LIC may have changed this page layout.");
      } else {
        warnings.push(category.name + ": " + String(result.reason && result.reason.message || "could not be loaded"));
        pages.push({ ...category, products: [], lastUpdated: "", failed: true });
      }
    });

    const products = mergeProducts(pages);
    if (!products.length) throw new Error(warnings.join("; ") || "No LIC products could be extracted.");
    const activeCount = products.filter(product => product.status !== "withdrawn").length;
    const withdrawnCount = products.filter(product => product.status === "withdrawn").length;
    const riderCount = products.filter(product => product.categoryKeys.includes("rider")).length;
    const groupCount = products.filter(product => product.scopes.includes("group")).length;

    return res.status(200).json({
      catalogVersion: "2.0",
      fetchedAt: new Date().toISOString(),
      sourceUrl: LIC + "/sitemap",
      partial: warnings.length > 0 || pages.some(page => page.failed),
      warnings,
      totals: { all: products.length, active: activeCount, withdrawn: withdrawnCount, riders: riderCount, group: groupCount },
      sourcePages: pages.map(page => ({
        category: page.name, key: page.key, status: page.status || "active",
        lastUpdated: page.lastUpdated || "", sourceUrl: page.url,
        count: page.products.length, failed: !!page.failed
      })),
      products
    });
  } catch (error) {
    return res.status(502).json({
      error: "Could not read the official LIC catalogue.",
      detail: String(error.message || error)
    });
  }
};