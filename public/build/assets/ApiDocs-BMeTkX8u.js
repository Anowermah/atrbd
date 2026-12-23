import{j as e,H as t,L as s}from"./app-Cg7KiC7m.js";import{M as o}from"./MainLayout-2JpHxWuE.js";import{A as a}from"./arrow-left-NVDj9z7I.js";import{C as r}from"./code-xml-B-2_uxnY.js";import"./ApplicationLogo-BQ_Kxyql.js";import"./createLucideIcon-CgnqCvEV.js";import"./x-3uUSLh5T.js";import"./image-DX3v_Aw1.js";import"./flame-CmPSr0-Y.js";import"./arrow-right-Bty6otl1.js";import"./award-DFdCziz7.js";import"./camera-BBXbMb6l.js";import"./download-DuFQRyNc.js";import"./send-CxWaCztG.js";import"./clock-CkPN76Dq.js";import"./smartphone-UOH8oqQu.js";function y(){return e.jsxs(o,{children:[e.jsx(t,{title:"News Pilot Developer API Docs"}),e.jsxs("div",{className:"max-w-4xl mx-auto px-4 py-10 space-y-6",children:[e.jsxs(s,{href:"/news-card/automation",className:"inline-flex items-center gap-1.5 text-xs font-bold text-slate-600",children:[e.jsx(a,{className:"w-4 h-4"})," নিউজ পাইলট ড্যাশবোর্ডে ফিরুন"]}),e.jsxs("div",{className:"bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5 shadow-xs",children:[e.jsxs("div",{className:"flex items-center gap-2.5",children:[e.jsx(r,{className:"w-6 h-6 text-brand-600"}),e.jsx("h1",{className:"text-2xl font-extrabold text-slate-900",children:"News Pilot Webhook & Developer API"})]}),e.jsx("p",{className:"text-sm text-slate-600",children:"WordPress, Laravel বা যেকোনো কাস্টম পোর্টাল থেকে নতুন আর্টিকেল প্রকাশের সাথে সাথে নিচের এন্ডপয়েন্টে POST রিকোয়েস্ট পাঠিয়ে অটোমেটিক নিউজ কার্ড ও Facebook পোস্ট ট্রিগার করতে পারেন।"}),e.jsx("pre",{className:"p-4 rounded-2xl bg-slate-900 text-emerald-300 text-xs overflow-x-auto",children:`POST /api/v1/news-card/webhook
Headers:
  X-API-Key: <YOUR_PORTAL_API_KEY>
  Content-Type: application/json

Body:
{
  "title": "আপনার নিউজের শিরোনাম",
  "url": "https://yoursite.com/news/123",
  "image_url": "https://yoursite.com/uploads/photo.jpg"
}`})]})]})]})}export{y as default};
