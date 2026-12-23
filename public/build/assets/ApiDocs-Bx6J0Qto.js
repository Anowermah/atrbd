import{j as e,H as t,L as s}from"./app-Byp-n6IZ.js";import{M as o}from"./MainLayout-ADwsDR5v.js";import{A as r}from"./arrow-left-DMSBKASn.js";import{C as a}from"./code-xml-9--9wszv.js";import"./ApplicationLogo-Pzcz8F79.js";import"./createLucideIcon-D4_S44QG.js";import"./x-DsDJr9T9.js";import"./bell-DO8iHY-i.js";import"./image-p4rapIfK.js";import"./flame-DaZMmjli.js";import"./arrow-right-DTN1WHQA.js";import"./award-BAnNfCCu.js";import"./credit-card-JJoh82rb.js";import"./camera-C5WZlOtN.js";import"./download-DQPeJSkc.js";import"./send-B_yFfNSH.js";import"./clock-CA-k2qd2.js";import"./smartphone-CXrSZKHk.js";function A(){return e.jsxs(o,{children:[e.jsx(t,{title:"News Pilot Developer API Docs"}),e.jsxs("div",{className:"max-w-4xl mx-auto px-4 py-10 space-y-6",children:[e.jsxs(s,{href:"/news-card/automation",className:"inline-flex items-center gap-1.5 text-xs font-bold text-slate-600",children:[e.jsx(r,{className:"w-4 h-4"})," নিউজ পাইলট ড্যাশবোর্ডে ফিরুন"]}),e.jsxs("div",{className:"bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5 shadow-xs",children:[e.jsxs("div",{className:"flex items-center gap-2.5",children:[e.jsx(a,{className:"w-6 h-6 text-brand-600"}),e.jsx("h1",{className:"text-2xl font-extrabold text-slate-900",children:"News Pilot Webhook & Developer API"})]}),e.jsx("p",{className:"text-sm text-slate-600",children:"WordPress, Laravel বা যেকোনো কাস্টম পোর্টাল থেকে নতুন আর্টিকেল প্রকাশের সাথে সাথে নিচের এন্ডপয়েন্টে POST রিকোয়েস্ট পাঠিয়ে অটোমেটিক নিউজ কার্ড ও Facebook পোস্ট ট্রিগার করতে পারেন।"}),e.jsx("pre",{className:"p-4 rounded-2xl bg-slate-900 text-emerald-300 text-xs overflow-x-auto",children:`POST /api/v1/news-card/webhook
Headers:
  X-API-Key: <YOUR_PORTAL_API_KEY>
  Content-Type: application/json

Body:
{
  "title": "আপনার নিউজের শিরোনাম",
  "url": "https://yoursite.com/news/123",
  "image_url": "https://yoursite.com/uploads/photo.jpg"
}`})]})]})]})}export{A as default};
