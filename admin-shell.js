(() => {
  "use strict";

  const frame = document.getElementById("adminContentFrame");
  const dashboardHome = document.getElementById("dashboardHome");
  const helpButton = document.getElementById("helpBtn");
  if (!frame || !dashboardHome) return;

  const pagePaths = new Set([
    "/admin-profile.html",
    "/admin-users.html",
    "/admin-courses.html",
    "/admin-exams.html",
    "/academic-structure.html",
    "/admin-blog-library.html",
    "/admin-messages.html",
    "/admin-notifications.html",
    "/admin-center-codes.html"
  ]);
  const settingsPaths = new Set([
    "/settings/branding",
    "/settings/contact",
    "/settings/currency",
    "/settings/homepage",
    "/settings/language",
    "/settings/payment",
    "/settings/privacy",
    "/settings/registration",
    "/settings/sections",
    "/settings/seo",
    "/settings/welcome"
  ]);

  function resolveAdminPage(value) {
    let url;
    try {
      url = new URL(value, window.location.href);
    } catch (_) {
      return null;
    }
    if (url.origin !== window.location.origin) return null;

    let path = url.pathname.replace(/\/+$/, "") || "/";
    if (path === "/admin.html") {
      return { home: true, path: "/admin.html", search: "", hash: "", href: "/admin.html" };
    }
    if (path === "/settings/info") path = "/settings-info.html";
    else if (settingsPaths.has(path)) path += "/";
    else if (!pagePaths.has(path)) return null;

    return {
      home: false,
      path: path,
      search: url.search,
      hash: url.hash,
      href: path + url.search + url.hash
    };
  }

  function updateActiveNavigation(route) {
    document.querySelectorAll(".side a[href], .side-submenu a[href]").forEach((link) => {
      const target = resolveAdminPage(link.href);
      const samePath = target && route &&
        target.home === route.home &&
        target.path.replace(/\/+$/, "") === route.path.replace(/\/+$/, "");
      const queryMatches = !target || !target.search || target.search === route.search;
      const active = Boolean(samePath && queryMatches);
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });

    const isSettingsPage = !route.home && route.path.indexOf("/settings/") === 0;
    const settingsMenu = document.getElementById("orgSettingsSubmenu");
    const settingsToggle = document.getElementById("orgSettingsToggle");
    if (isSettingsPage && settingsMenu && settingsToggle) {
      settingsMenu.hidden = false;
      settingsToggle.setAttribute("aria-expanded", "true");
    }

    const isMessagesPage = !route.home &&
      (route.path === "/admin-messages.html" || route.path === "/admin-notifications.html");
    const messagesMenu = document.getElementById("adminMessagesSubmenu");
    if (isMessagesPage && messagesMenu) messagesMenu.hidden = false;
  }

  function renderRoute(route, updateHistory) {
    if (!route) return;

    if (updateHistory) {
      const next = new URL("/admin.html", window.location.origin);
      if (!route.home) next.searchParams.set("page", route.href);
      window.history.pushState({ adminPage: route.href }, "", next);
    }

    dashboardHome.hidden = !route.home;
    frame.hidden = route.home;
    if (helpButton) helpButton.hidden = !route.home;

    if (!route.home) {
      const nextSrc = new URL(route.href, window.location.origin).href;
      if (frame.src !== nextSrc) {
        frame.style.opacity = "0";
        frame.src = nextSrc;
      }
    }
    updateActiveNavigation(route);
  }

  function renderFromAddressBar() {
    const requested = new URLSearchParams(window.location.search).get("page");
    if (!requested) {
      renderRoute({ home: true, path: "/admin.html", search: "", hash: "", href: "/admin.html" }, false);
      return;
    }
    const route = resolveAdminPage(requested);
    if (!route) {
      window.history.replaceState({}, "", "/admin.html");
      renderRoute({ home: true, path: "/admin.html", search: "", hash: "", href: "/admin.html" }, false);
      return;
    }
    renderRoute(route, false);
  }

  function handleAdminLink(event, anchor) {
    if (!anchor || anchor.target && anchor.target !== "_self" || anchor.hasAttribute("download")) return;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const route = resolveAdminPage(anchor.href);
    if (!route) return;

    event.preventDefault();
    event.stopPropagation();
    renderRoute(route, true);
  }

  document.addEventListener("click", (event) => {
    const target = event.target;
    handleAdminLink(event, target && typeof target.closest === "function" ? target.closest("a[href]") : null);
  }, true);

  frame.addEventListener("load", () => {
    let childWindow;
    let childDocument;
    try {
      childWindow = frame.contentWindow;
      childDocument = frame.contentDocument;
      if (!childWindow || !childDocument) return;

      const childPath = new URL(childWindow.location.href).pathname;
      if (childPath === "/admin-login.html" || childPath === "/login.html") {
        window.location.replace(childWindow.location.href);
        return;
      }

      if (!childDocument.getElementById("admin-shell-frame-style")) {
        const style = childDocument.createElement("style");
        style.id = "admin-shell-frame-style";
        style.textContent =
          "html,body{height:auto!important;min-height:100%!important;overflow-x:hidden!important}" +
          "body{margin:0!important;background:transparent!important}" +
          "body>header,header.topbar,header.top,.topbar,.side,.sidebar,.admin-sidebar{display:none!important}" +
          "body>.flex.min-h-screen,body>.admin-layout,body>.shell,body>.layout{display:block!important;min-height:0!important;height:auto!important}" +
          "body>.flex.min-h-screen>aside,body>.admin-layout>aside,body>.shell>aside,body>.layout>aside{display:none!important}" +
          "body>.flex.min-h-screen>main,body>.admin-layout>main,body>.shell>main,body>.layout>main,body>main,main.main-content{width:100%!important;max-width:100%!important;min-width:0!important;margin:0!important}" +
          "body>.shell>main{padding-bottom:40px!important}" +
          "main.main-content{padding:22px!important}";
        childDocument.head.appendChild(style);
      }

      frame.style.opacity = "1";

      if (!childDocument.documentElement.dataset.adminShellNavigationBound) {
        childDocument.documentElement.dataset.adminShellNavigationBound = "true";
        childDocument.addEventListener("click", (event) => {
          const target = event.target;
          handleAdminLink(event, target && typeof target.closest === "function" ? target.closest("a[href]") : null);
        }, true);
      }
    } catch (error) {
      console.error("Unable to prepare the admin content page:", error);
    }
  });

  window.addEventListener("popstate", renderFromAddressBar);
  renderFromAddressBar();
})();