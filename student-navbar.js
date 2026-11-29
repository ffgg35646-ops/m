(() => {
  const applyStudentName = async () => {
    try {
      const response = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) return;
      const data = await response.json();
      const name = String(data?.user?.name || '').trim();
      const role = String(data?.user?.role || 'student').trim().toLowerCase();
      if (!data?.ok || !name || role !== 'student') return;
      document.documentElement.dataset.studentAuthenticated = 'true';

      // Keep the student navigation consistent with the dashboard on every student page.
      const currentPage = window.location.pathname.split('/').pop() || 'dashboard.html';
      const activeKey = ['courses.html', 'course-details.html'].includes(currentPage) ? 'courses'
        : ['library.html', 'library-details.html'].includes(currentPage) ? 'library'
        : currentPage === 'blog.html' ? 'blog'
        : currentPage === 'student-support.html' ? 'support'
        : currentPage === 'dashboard.html' ? 'home' : '';
      const navigationLinks = [
        ['home', 'الرئيسية', 'dashboard.html'],
        ['courses', 'كورساتي', 'courses.html'],
        ['library', 'كتبي', 'library.html'],
        ['blog', 'المدونة', 'blog.html'],
        ['support', 'تواصل معنا', 'student-support.html']
      ];
      document.querySelectorAll('header .topnav, header .toplinks, header.site-nav nav, .site-nav nav, header[data-shared-page-nav] nav, header .global-site-links, header .global-site-mobile-links').forEach(nav => {
        nav.replaceChildren();
        navigationLinks.forEach(([key, label, href]) => {
          const link = document.createElement('a');
          link.href = href;
          link.textContent = label;
          if (key === activeKey) {
            link.classList.add('active');
            link.setAttribute('aria-current', 'page');
          }
          nav.appendChild(link);
        });
      });
      if (!document.getElementById('student-navigation-consistency')) {
        const style = document.createElement('style');
        style.id = 'student-navigation-consistency';
        style.textContent = `
          header.top, header.topbar, header.site-nav, .site-nav, header.global-site-navbar, header.nav[data-shared-page-nav] {
            min-height:66px!important;height:66px!important;padding:0 clamp(14px,3vw,38px)!important;
            background:#fff!important;border-bottom:1px solid #e8edf3!important;box-shadow:none!important;
            display:flex!important;align-items:center!important;justify-content:space-between!important;
            gap:18px!important;position:sticky!important;top:0!important;z-index:50!important;
          }
          header.top .topnav, header.topbar .toplinks, header.site-nav nav, .site-nav nav, header.global-site-navbar .global-site-links, header.global-site-navbar .global-site-mobile-links, header.nav[data-shared-page-nav] nav {
            display:flex!important;align-items:center!important;gap:22px!important;
          }
          header.top .topnav a, header.topbar .toplinks a, header.site-nav nav a, .site-nav nav a, header.global-site-navbar .global-site-links a, header.global-site-navbar .global-site-mobile-links a, header.nav[data-shared-page-nav] nav a {
            color:#475569!important;font-size:13px!important;font-weight:700!important;text-decoration:none!important;
            padding:8px 0!important;border:0!important;background:transparent!important;
          }
          header.top .topnav a.active, header.topbar .toplinks a.active, header.site-nav nav a[aria-current="page"], .site-nav nav a[aria-current="page"], header.global-site-navbar nav a[aria-current="page"],
          header.nav[data-shared-page-nav] nav a[aria-current="page"] {
            color:#168bd0!important;position:relative!important;
          }
          header.top .topnav a.active:after, header.topbar .toplinks a.active:after, header.site-nav nav a[aria-current="page"]:after, .site-nav nav a[aria-current="page"]:after, header.global-site-navbar nav a[aria-current="page"]:after,
          header.nav[data-shared-page-nav] nav a[aria-current="page"]:after {
            content:"";position:absolute;inset-inline:0;bottom:-17px;height:2px;background:#168bd0;border-radius:2px;
          }
          @media(max-width:760px){
            header.top,header.topbar,header.site-nav,.site-nav,header.global-site-navbar,header.nav[data-shared-page-nav]{min-height:60px!important;height:60px!important;padding:0 12px!important}
            header.top .topnav,header.topbar .toplinks{display:none!important}
            header.site-nav nav,.site-nav nav,header.global-site-navbar .global-site-links{display:flex!important;overflow-x:auto!important;white-space:nowrap!important;gap:8px!important}
          }`;
        document.head.appendChild(style);
      }

      document.querySelectorAll('[data-student-name]').forEach(node => {
        node.textContent = name;
      });
      document.querySelectorAll('[data-student-greeting]').forEach(node => {
        node.textContent = 'مرحبا ' + name;
      });

      const firstInitial = Array.from(name)[0] || 'م';
      document.querySelectorAll('[data-student-avatar]').forEach(node => {
        node.textContent = firstInitial;
      });

      const pageParams = new URLSearchParams(window.location.search);
      const currentPath = window.location.pathname.split('/').pop() || '';
      const coursePurchase = document.getElementById('purchaseLink');
      if (coursePurchase && currentPath === 'course-details.html') {
        const courseId = pageParams.get('courseId') || '';
        coursePurchase.href = 'orders.html?targetType=courses&targetId=' + encodeURIComponent(courseId);
        coursePurchase.textContent = 'تفعيل الكورس بكود';
      }
      const bookPurchase = document.getElementById('buyLink');
      if (bookPurchase && currentPath === 'library-details.html') {
        const productId = pageParams.get('productId') || '';
        bookPurchase.href = 'orders.html?targetType=library&targetId=' + encodeURIComponent(productId);
        bookPurchase.textContent = 'تفعيل الكتاب بكود';
      }
      const resolveOwnedContentAction = async () => {
        try {
          if (coursePurchase && currentPath === 'course-details.html') {
            const response = await fetch('/api/student/courses', { credentials: 'same-origin', cache: 'no-store' });
            const result = await response.json();
            const owned = (result.courses || []).find(item => item.id === pageParams.get('courseId'));
            if (response.ok && result.ok && owned) {
              coursePurchase.href = 'courses.html?courseId=' + encodeURIComponent(owned.id);
              coursePurchase.textContent = 'ابدأ الدراسة';
            }
          }
          if (bookPurchase && currentPath === 'library-details.html') {
            const response = await fetch('/api/student/books', { credentials: 'same-origin', cache: 'no-store' });
            const result = await response.json();
            const owned = (result.books || []).find(item => item.id === pageParams.get('productId'));
            if (response.ok && result.ok && owned) {
              if (owned.fileUrl) {
                bookPurchase.href = owned.fileUrl;
                bookPurchase.target = '_blank';
                bookPurchase.rel = 'noopener noreferrer';
                bookPurchase.textContent = 'قراءة / تحميل الكتاب';
              } else if (owned.type === 'physical') {
                bookPurchase.href = 'orders.html';
                bookPurchase.textContent = 'متابعة طلب الكتاب';
              } else {
                bookPurchase.href = 'library.html';
                bookPurchase.textContent = 'الكتاب موجود في مكتبتك';
              }
            }
          }
        } catch (_) {}
      };
      resolveOwnedContentAction();
      document.querySelectorAll('[data-shared-page-nav]').forEach(header => {
        const nav = header.querySelector('nav');
        if (nav) {
          const currentPage = location.pathname.split('/').pop() || '';
          const links = [
            ['الرئيسية', 'dashboard.html', false],
            ['كورساتي', 'courses.html', currentPage === 'course-details.html'],
            ['كتبي', 'library.html', currentPage === 'library-details.html'],
            ['المدونة', 'blog.html', false],
            ['تواصل معنا', 'student-support.html', false]
          ];
          nav.replaceChildren();
          links.forEach(([label, href, active]) => {
            const link = document.createElement('a');
            link.href = href;
            link.textContent = label;
            if (active) link.setAttribute('aria-current', 'page');
            nav.appendChild(link);
          });
        }
        const actions = header.querySelector('.actions');
        if (actions) {
          actions.replaceChildren();
          const accountLink = document.createElement('a');
          accountLink.className = 'btn btn-outline';
          accountLink.href = 'account.html';
          accountLink.textContent = 'حسابي';
          const greeting = document.createElement('span');
          greeting.className = 'tool';
          greeting.textContent = 'مرحبا ' + name;
          const language = document.createElement('button');
          language.className = 'tool';
          language.type = 'button';
          language.setAttribute('aria-label', 'اللغة');
          language.textContent = '🌐';
          const currency = document.createElement('span');
          currency.className = 'tool';
          currency.textContent = 'EGP';
          const logoutLink = document.createElement('a');
          logoutLink.className = 'btn btn-outline';
          logoutLink.href = 'login.html';
          logoutLink.dataset.studentLogout = 'true';
          logoutLink.textContent = 'تسجيل الخروج';
          actions.append(accountLink, greeting, language, currency, logoutLink);
        }
      });

      const dashboardHeading = document.querySelector('.welcome h1');
      if (dashboardHeading) dashboardHeading.textContent = 'مرحباً بك، ' + name + ' 👋';

      const courseHeader = document.querySelector('.top .user');
      if (courseHeader && courseHeader.hasAttribute('data-student-greeting')) {
        courseHeader.textContent = 'مرحبا ' + name + '　|　EGP';
      }
    } catch (error) {
      // Keep the page usable if the session endpoint is temporarily unavailable.
    }
  };

  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    const purchase = target?.closest('[data-student-purchase]');
    const logout = target?.closest('[data-student-logout], .logout, button.menu-logout');
    if (!purchase && !logout) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (purchase) {
      const type = purchase.dataset.studentPurchase;
      const targetId = purchase.dataset.targetId || '';
      if (!['courses', 'library'].includes(type) || !targetId) return;
      const orderPath = 'orders.html?targetType=' + encodeURIComponent(type) + '&targetId=' + encodeURIComponent(targetId);
      fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' })
        .then(async response => ({ ok: response.ok, data: await response.json().catch(() => ({})) }))
        .then(({ ok, data }) => {
          const role = String(data?.user?.role || '').trim().toLowerCase();
          if (ok && data?.ok && role === 'student') window.location.assign(orderPath);
          else window.location.assign('login.html?next=' + encodeURIComponent(orderPath));
        })
        .catch(() => window.location.assign('login.html?next=' + encodeURIComponent(orderPath)));
      return;
    }
    fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
      .catch(() => {})
      .finally(() => window.location.replace('login.html'));
  }, true);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyStudentName, { once: true });
  } else {
    applyStudentName();
  }
})();
