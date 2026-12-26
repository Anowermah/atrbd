import{j as e,H as t,L as s}from"./app-K2n0bjkK.js";import{M as o}from"./MainLayout-rWWEY6Df.js";import{A as r}from"./arrow-left-Cp4ppDjl.js";import{C as a}from"./code-xml-BVeHN_lC.js";import"./ApplicationLogo-DJo6kqhx.js";import"./createLucideIcon-Bm5HAxs2.js";import"./PwaInstallBanner-BvDexSo-.js";import"./image-lhUT0wsy.js";import"./arrow-right-CGGvbYKx.js";import"./check-check-Dht5ZxrJ.js";import"./heart-XPoUOGRa.js";import"./flame-rjXIMePn.js";import"./user-BS54A2ay.js";import"./award-t-B_p7j-.js";import"./zoom-in-DeIdwKf6.js";import"./lock-Dvpk7jDZ.js";import"./upload-BUccQQvh.js";import"./send-D5lijcJa.js";import"./clock-Bv6OCi9y.js";function g(){return e.jsxs(o,{children:[e.jsx(t,{title:"News Pilot Developer API Docs"}),e.jsxs("div",{className:"max-w-4xl mx-auto px-4 py-10 space-y-6",children:[e.jsxs(s,{href:"/news-card/automation",className:"inline-flex items-center gap-1.5 text-xs font-bold text-slate-600",children:[e.jsx(r,{className:"w-4 h-4"})," নিউজ পাইলট ড্যাশবোর্ডে ফিরুন"]}),e.jsxs("div",{className:"bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5 shadow-xs",children:[e.jsxs("div",{className:"flex items-center gap-2.5",children:[e.jsx(a,{className:"w-6 h-6 text-brand-600"}),e.jsx("h1",{className:"text-2xl font-extrabold text-slate-900",children:"News Pilot Webhook & Developer API"})]}),e.jsx("p",{className:"text-sm text-slate-600",children:"WordPress, Laravel বা যেকোনো কাস্টম পোর্টাল থেকে নতুন আর্টিকেল প্রকাশের সাথে সাথে নিচের এন্ডপয়েন্টে POST রিকোয়েস্ট পাঠিয়ে অটোমেটিক নিউজ কার্ড ও Facebook পোস্ট ট্রিগার করতে পারেন।"}),e.jsx("pre",{className:"p-4 rounded-2xl bg-slate-900 text-emerald-300 text-xs overflow-x-auto",children:`POST /api/v1/news-card/webhook
Headers:
  X-API-Key: <YOUR_PORTAL_API_KEY>
  Content-Type: application/json

Body:
{
  "title": "আপনার নিউজের শিরোনাম",
  "url": "https://yoursite.com/news/123",
  "image_url": "https://yoursite.com/uploads/photo.jpg"
}`})]})]})]})}export{g as default};
