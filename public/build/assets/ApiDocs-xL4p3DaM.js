import{r as i,j as e,H as g,L as o}from"./framework-vendor-BPVe2Y1e.js";import{M as f}from"./MainLayout-UzFeUEnV.js";import{b5 as N,p as w,H as k,b0 as y,a as _,j as x,k as p,aI as P,b as T}from"./ui-vendor-BLaJmmte.js";import"./app-CiYGdvGb.js";import"./ApplicationLogo-B4MWNF2O.js";import"./navigation-Bdb6VXTi.js";function E({webhookUrl:s="https://atrbd.com/api/v1/news-card/webhook",appUrl:m="https://atrbd.com",wpPluginEnabled:h=!0,hasPortalKey:b=!1}){const[l,j]=i.useState("curl"),[a,d]=i.useState(null),n={curl:`curl -X POST "${s}" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json" \\
  -H "X-API-Key: atr_YOUR_PORTAL_API_KEY" \\
  -d '{
    "title": "ঢাকায় শুরু হলো প্রযুক্তি মেলা ২০২৬",
    "url": "https://yoursite.com/news/123",
    "image_url": "https://yoursite.com/uploads/photo.jpg"
  }'`,php:`<?php
$ch = curl_init('${s}');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 15,
    CURLOPT_HTTPHEADER => [
        'Content-Type: application/json',
        'Accept: application/json',
        'X-API-Key: atr_YOUR_PORTAL_API_KEY',
    ],
    CURLOPT_POSTFIELDS => json_encode([
        'title' => 'ঢাকায় শুরু হলো প্রযুক্তি মেলা ২০২৬',
        'url' => 'https://yoursite.com/news/123',
        'image_url' => 'https://yoursite.com/uploads/photo.jpg',
    ], JSON_UNESCAPED_UNICODE),
]);
$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);`,js:`const res = await fetch('${s}', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-API-Key': 'atr_YOUR_PORTAL_API_KEY',
  },
  body: JSON.stringify({
    title: 'ঢাকায় শুরু হলো প্রযুক্তি মেলা ২০২৬',
    url: 'https://yoursite.com/news/123',
    image_url: 'https://yoursite.com/uploads/photo.jpg',
  }),
});
const data = await res.json();
console.log(data.card_image_url);`,test:`curl -X POST "${s}" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json" \\
  -H "X-API-Key: atr_YOUR_PORTAL_API_KEY" \\
  -d '{ "test": true }'`},u=`{
  "success": true,
  "status": "posted",
  "card_rendered": true,
  "card_image_url": "${m}/storage/social_cards/card_example.png",
  "fb_post_id": "1234567890_987654321",
  "message": "Webhook received & branded HD card generated.",
  "log": {
    "id": 42,
    "article_url": "https://yoursite.com/news/123",
    "article_title": "ঢাকায় শুরু হলো প্রযুক্তি মেলা ২০২৬",
    "status": "posted",
    "message": "Webhook received & branded HD card generated."
  }
}`,c=async(t,r)=>{try{await navigator.clipboard.writeText(r),d(t),setTimeout(()=>d(null),1800)}catch{}};return e.jsxs(f,{children:[e.jsx(g,{title:"WordPress প্লাগইন ও Developer REST API ডকুমেন্টেশন — ATRBD"}),e.jsxs("div",{className:"max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6",children:[e.jsxs(o,{href:"/news-card/automation",className:"inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-brand-700",children:[e.jsx(N,{className:"w-4 h-4"}),e.jsx("span",{children:"নিউজ পাইলট ড্যাশবোর্ডে ফিরুন"})]}),e.jsxs("div",{className:"rounded-3xl emerald-gradient text-white p-6 sm:p-8 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6",children:[e.jsxs("div",{className:"space-y-2 max-w-2xl",children:[e.jsxs("span",{className:"inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold",children:[e.jsx(w,{className:"w-3.5 h-3.5"}),e.jsx("span",{children:"v1.1.0 · Gutenberg Safe · CSRF Exempt"})]}),e.jsx("h1",{className:"text-2xl sm:text-3xl font-black tracking-tight",children:"WordPress প্লাগইন ও REST Webhook API"}),e.jsx("p",{className:"text-xs sm:text-sm text-emerald-100 leading-relaxed",children:"WordPress, Laravel বা যেকোনো কাস্টম নিউজ পোর্টাল থেকে নতুন পোস্ট প্রকাশের সাথে সাথে অটোমেটিক HD বাংলা ফটোকার্ড তৈরি ও Facebook পেজে অটো-পোস্ট (ফার্স্ট কমেন্টে লিংকসহ) চালু করুন।"})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0",children:[h&&e.jsxs("a",{href:"/news-card/wordpress-plugin/download",className:"inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-brand-700 hover:bg-emerald-50 text-xs font-black shadow-md transition-all",children:[e.jsx(k,{className:"w-4 h-4"}),e.jsx("span",{children:"WordPress প্লাগইন (.zip)"})]}),e.jsxs(o,{href:"/news-card/automation",className:"inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-extrabold transition-all",children:[e.jsx(y,{className:"w-4 h-4"}),e.jsx("span",{children:b?"API Key দেখুন":"API Key তৈরি করুন"})]})]})]}),e.jsxs("div",{className:"bg-white dark:bg-slate-900 rounded-3xl border border-emerald-100 dark:border-slate-800 p-6 shadow-xs space-y-4",children:[e.jsxs("h2",{className:"text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2",children:[e.jsx(_,{className:"w-5 h-5 text-emerald-600"}),e.jsx("span",{children:"WordPress সেটআপ গাইড (৩ ধাপ)"})]}),e.jsxs("div",{className:"grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs",children:[e.jsxs("div",{className:"rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 space-y-1",children:[e.jsx("p",{className:"font-black text-brand-700 dark:text-emerald-400",children:"ধাপ ১ · প্লাগইন আপলোড"}),e.jsx("p",{className:"text-slate-600 dark:text-slate-300 leading-relaxed",children:"ZIP ডাউনলোড করে WordPress Admin → Plugins → Add New → Upload Plugin থেকে ইনস্টল ও অ্যাক্টিভেট করুন।"})]}),e.jsxs("div",{className:"rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 space-y-1",children:[e.jsx("p",{className:"font-black text-brand-700 dark:text-emerald-400",children:"ধাপ ২ · API Key বসান"}),e.jsx("p",{className:"text-slate-600 dark:text-slate-300 leading-relaxed",children:"Settings → ATRBD Photocard-এ গিয়ে নিউজ পাইলট থেকে পাওয়া আপনার `atr_...` API Key ও Endpoint সেভ করুন।"})]}),e.jsxs("div",{className:"rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 space-y-1",children:[e.jsx("p",{className:"font-black text-brand-700 dark:text-emerald-400",children:"ধাপ ৩ · Test Connection"}),e.jsx("p",{className:"text-slate-600 dark:text-slate-300 leading-relaxed",children:"“Test Connection to ATRBD” বাটনে ক্লিক করে সংযোগ নিশ্চিত করুন। v1.1 Gutenberg Featured Image সেভ হওয়ার পরে ফায়ার হয়।"})]})]})]}),e.jsxs("div",{className:"bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5 shadow-xs",children:[e.jsxs("div",{className:"flex flex-wrap items-center justify-between gap-3",children:[e.jsxs("div",{className:"flex items-center gap-2 min-w-0",children:[e.jsx("span",{className:"px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-black",children:"POST"}),e.jsx("code",{className:"text-xs sm:text-sm font-bold text-slate-900 dark:text-emerald-300 truncate",children:s})]}),e.jsxs("button",{type:"button",onClick:()=>c("endpoint",s),className:"inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 text-xs font-bold text-slate-700 dark:text-slate-200",children:[a==="endpoint"?e.jsx(x,{className:"w-3.5 h-3.5 text-emerald-600"}):e.jsx(p,{className:"w-3.5 h-3.5"}),e.jsx("span",{children:a==="endpoint"?"কপি হয়েছে":"URL কপি"})]})]}),e.jsxs("div",{className:"flex flex-wrap items-center justify-between gap-2",children:[e.jsx("div",{className:"inline-flex rounded-full bg-slate-100 dark:bg-slate-800 p-1 gap-1",children:[["curl","cURL"],["php","PHP"],["js","JavaScript"],["test","Test Ping"]].map(([t,r])=>e.jsx("button",{type:"button",onClick:()=>j(t),className:`px-3 py-1 rounded-full text-xs font-extrabold transition-all ${l===t?"emerald-gradient text-white shadow-2xs":"text-slate-600 dark:text-slate-300"}`,children:r},t))}),e.jsxs("button",{type:"button",onClick:()=>c("snippet",n[l]),className:"inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200",children:[a==="snippet"?e.jsx(x,{className:"w-3.5 h-3.5 text-emerald-600"}):e.jsx(p,{className:"w-3.5 h-3.5"}),e.jsx("span",{children:a==="snippet"?"কপি হয়েছে":"কোড কপি"})]})]}),e.jsx("pre",{className:"p-4 rounded-2xl bg-slate-950 text-emerald-300 text-xs overflow-x-auto leading-relaxed",children:n[l]}),e.jsxs("div",{className:"space-y-2",children:[e.jsxs("h3",{className:"text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5",children:[e.jsx(P,{className:"w-4 h-4 text-brand-600"}),e.jsx("span",{children:"নমুনা JSON রেসপন্স (200 OK)"})]}),e.jsx("pre",{className:"p-4 rounded-2xl bg-slate-900 text-sky-200 text-xs overflow-x-auto leading-relaxed",children:u})]}),e.jsxs("div",{className:"overflow-x-auto",children:[e.jsxs("h3",{className:"text-sm font-black text-slate-900 dark:text-white mb-2 flex items-center gap-1.5",children:[e.jsx(T,{className:"w-4 h-4 text-brand-600"}),e.jsx("span",{children:"HTTP স্ট্যাটাস কোড ও নিরাপত্তা"})]}),e.jsxs("table",{className:"w-full text-left text-xs border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden",children:[e.jsx("thead",{className:"bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200",children:e.jsxs("tr",{children:[e.jsx("th",{className:"p-2.5 font-extrabold",children:"কোড"}),e.jsx("th",{className:"p-2.5 font-extrabold",children:"অর্থ"})]})}),e.jsxs("tbody",{className:"divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300",children:[e.jsxs("tr",{children:[e.jsx("td",{className:"p-2.5 font-mono font-bold text-emerald-700",children:"200"}),e.jsxs("td",{className:"p-2.5",children:["সফল — কার্ড তৈরি হয়েছে (অথবা ",e.jsx("code",{children:"test: true"})," সংযোগ নিশ্চিত হয়েছে)।"]})]}),e.jsxs("tr",{children:[e.jsx("td",{className:"p-2.5 font-mono font-bold text-rose-700",children:"401"}),e.jsxs("td",{className:"p-2.5",children:[e.jsx("code",{children:"X-API-Key"})," ফাঁকা, ভুল বা নিষ্ক্রিয়।"]})]}),e.jsxs("tr",{children:[e.jsx("td",{className:"p-2.5 font-mono font-bold text-amber-700",children:"422"}),e.jsxs("td",{className:"p-2.5",children:["প্রয়োজনীয় ফিল্ড (",e.jsx("code",{children:"title"})," বা বৈধ ",e.jsx("code",{children:"url"}),") অনুপস্থিত।"]})]}),e.jsxs("tr",{children:[e.jsx("td",{className:"p-2.5 font-mono font-bold text-amber-700",children:"429"}),e.jsx("td",{className:"p-2.5",children:"রেট লিমিট অতিক্রান্ত (মিনিটে সর্বোচ্চ ৬০টি রিকোয়েস্ট)।"})]}),e.jsxs("tr",{children:[e.jsx("td",{className:"p-2.5 font-mono font-bold text-slate-700 dark:text-slate-300",children:"503"}),e.jsx("td",{className:"p-2.5",children:"প্ল্যাটফর্ম রক্ষণাবেক্ষণ মোডে রয়েছে।"})]})]})]})]})]}),e.jsxs("div",{className:"bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-3",children:[e.jsx("h2",{className:"text-base font-black text-slate-900 dark:text-white",children:"অন্যান্য পাবলিক API এন্ডপয়েন্ট (GET)"}),e.jsx("div",{className:"grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs",children:[{path:"/api/daily-card/data?district=dhaka",desc:"৬৪ জেলার তারিখ, নামাজ ও আবহাওয়ার ডেটা"},{path:"/api/search/global?q=eid",desc:"ফ্রেম, রিসোর্স ও ক্রিয়েটর গ্লোবাল সার্চ"},{path:"/api/tools/frames-search?q=eid",desc:"BG রিমুভারের জন্য ফ্রেম তালিকা"},{path:"/monitor/feed",desc:"নিউজরুম লাইভ ব্রেকিং নিউজ ফিড"}].map(t=>e.jsxs("div",{className:"rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3",children:[e.jsxs("code",{className:"text-[11px] font-bold text-brand-700 dark:text-emerald-400 break-all",children:["GET ",t.path]}),e.jsx("p",{className:"text-[11px] text-slate-600 dark:text-slate-300 mt-1",children:t.desc})]},t.path))})]})]})]})}export{E as default};
