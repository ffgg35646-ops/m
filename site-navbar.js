(function(){
  "use strict";
  if (window.__globalSiteNavbarInstalled) return;
  window.__globalSiteNavbarInstalled = true;

  const path = (location.pathname || "/").replace(/\\/+$/, "").toLowerCase();
  const currentPage = path.endsWith("/public-courses.html") ? "courses"
    : path.endsWith("/public-library.html") ? "library"
    : path.endsWith("/public-blog.html") ? "blog"
    : path.endsWith("/support.html") ? "support"
    : path.endsWith("/login.html") ? "login"
    : path.endsWith("/register.html") ? "register"
    : path.endsWith("/course-details.html") ? "courses"
    : path.endsWith("/verify-code.html") ? "register"
    : path.endsWith("/forgot-password.html") ? "login"
    : "home";

  const links = [
    {key:"home",label:"الرئيسية",href:"index.html"},
    {key:"courses",label:"الكورسات",href:"public-courses.html"},
    {key:"live",label:"الجلسات المباشرة",href:"index.html#live"},
    {key:"library",label:"المكتبة",href:"public-library.html"},
    {key:"blog",label:"المدونة",href:"public-blog.html"},
    {key:"support",label:"تواصل معنا",href:"support.html"}
  ];

  function linkMarkup(item){
    const active = item.key === currentPage;
    return '<a href="'+item.href+'"'+(active?' aria-current="page"':'')+'>'+item.label+'</a>';
  }

  const header = document.querySelector("body > header") || document.querySelector("body header");
  if (!header) return;

  const markup = [
    '<header class="global-site-navbar" aria-label="التنقل الرئيسي">',
      '<a class="global-site-brand" href="index.html" aria-label="العودة إلى الرئيسية" title="شعار المنصة">',
        '<span class="global-site-brand-mark">',
          '<img data-site-logo alt="شعار المنصة" hidden>',
          '<span class="global-site-brand-fallback" aria-hidden="true">ع</span>',
        '</span>',
      '</a>',
      '<button class="global-site-mobile-toggle" type="button" aria-label="فتح قائمة التنقل" aria-expanded="false">☰</button>',
      '<nav class="global-site-links" aria-label="القائمة الرئيسية">'+links.map(linkMarkup).join("")+'</nav>',
      '<div class="global-site-actions">',
        '<a class="global-register" href="register.html">إنشاء حساب</a>',
        '<a class="global-login" href="login.html">تسجيل الدخول</a>',
        '<span class="global-site-currency" aria-label="العملة">EGP</span>',
      '</div>',
      '<nav class="global-site-mobile-links" aria-label="القائمة الرئيسية للموبايل">'+links.map(linkMarkup).join("")+'</nav>',
    '</header>'
  ].join("");

  header.outerHTML = markup;
  const nav = document.querySelector(".global-site-navbar");
  if (!nav) return;
  const toggle = nav.querySelector(".global-site-mobile-toggle");
  const mobileLinks = nav.querySelector(".global-site-mobile-links");
  toggle.addEventListener("click", function(){
    const open = mobileLinks.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "إغلاق قائمة التنقل" : "فتح قائمة التنقل");
    toggle.textContent = open ? "×" : "☰";
  });
  mobileLinks.addEventListener("click", function(event){
    if (event.target.closest("a")) {
      mobileLinks.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "فتح قائمة التنقل");
      toggle.textContent = "☰";
    }
  });
})();