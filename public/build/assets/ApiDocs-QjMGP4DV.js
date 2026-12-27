import{j as e,H as t,L as s}from"./app-Bl9cJ-AU.js";import{M as o}from"./MainLayout-D7a5Z-r_.js";import{A as r}from"./arrow-left-Bpd2i-W5.js";import{C as a}from"./code-xml-C7hnTS4p.js";import"./ApplicationLogo-B0NbK99H.js";import"./createLucideIcon-Cks0UcrT.js";import"./PwaInstallBanner-Df3QJoZL.js";import"./image-BwS9ZiBn.js";import"./arrow-right-DU3fqoGS.js";import"./check-check-DxMbe_PX.js";import"./phone-DqlC3IkN.js";import"./heart-LdXtlybS.js";import"./flame-zx24LYjW.js";import"./user-_pkT4HLH.js";import"./award-Di4VRcZq.js";import"./zoom-in-B9TQwzIB.js";import"./lock-hdzSjPbh.js";import"./upload-Ckk94624.js";import"./send-CpIPyF5i.js";import"./clock-CIlCb8Du.js";import"./GoogleOneTap-COkCzWoo.js";function _(){return e.jsxs(o,{children:[e.jsx(t,{title:"News Pilot Developer API Docs"}),e.jsxs("div",{className:"max-w-4xl mx-auto px-4 py-10 space-y-6",children:[e.jsxs(s,{href:"/news-card/automation",className:"inline-flex items-center gap-1.5 text-xs font-bold text-slate-600",children:[e.jsx(r,{className:"w-4 h-4"})," নিউজ পাইলট ড্যাশবোর্ডে ফিরুন"]}),e.jsxs("div",{className:"bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5 shadow-xs",children:[e.jsxs("div",{className:"flex items-center gap-2.5",children:[e.jsx(a,{className:"w-6 h-6 text-brand-600"}),e.jsx("h1",{className:"text-2xl font-extrabold text-slate-900",children:"News Pilot Webhook & Developer API"})]}),e.jsx("p",{className:"text-sm text-slate-600",children:"WordPress, Laravel বা যেকোনো কাস্টম পোর্টাল থেকে নতুন আর্টিকেল প্রকাশের সাথে সাথে নিচের এন্ডপয়েন্টে POST রিকোয়েস্ট পাঠিয়ে অটোমেটিক নিউজ কার্ড ও Facebook পোস্ট ট্রিগার করতে পারেন।"}),e.jsx("pre",{className:"p-4 rounded-2xl bg-slate-900 text-emerald-300 text-xs overflow-x-auto",children:`POST /api/v1/news-card/webhook
Headers:
  X-API-Key: <YOUR_PORTAL_API_KEY>
  Content-Type: application/json

Body:
{
  "title": "আপনার নিউজের শিরোনাম",
  "url": "https://yoursite.com/news/123",
  "image_url": "https://yoursite.com/uploads/photo.jpg"
}`})]})]})]})}export{_ as default};
