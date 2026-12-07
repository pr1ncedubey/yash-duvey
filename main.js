(() => {
  const header = document.getElementById("site-header");
  const primaryNav = document.getElementById("primary-nav");
  const menuToggle = document.getElementById("menu-toggle");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));
  const sections = Array.from(document.querySelectorAll("main section[id], footer[id]"));
  const revealElements = Array.from(document.querySelectorAll(".reveal"));
  const skillItems = Array.from(document.querySelectorAll(".skill-item[data-level]"));
  const filterButtons = Array.from(document.querySelectorAll(".filter-btn[data-filter]"));
  const projectCards = Array.from(document.querySelectorAll(".project-card[data-category]"));

  let slidersAnimated = false;

  function setActiveNav(sectionId) {
    navLinks.forEach((link) => {
      const matches = link.dataset.section === sectionId;
      link.classList.toggle("is-active", matches);
      if (matches) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function animateSkillSliders() {
    if (slidersAnimated) {
      return;
    }
    slidersAnimated = true;

    skillItems.forEach((item) => {
      const level = Number(item.dataset.level || 0);
      const clamped = Math.max(0, Math.min(100, level));
      const fill = item.querySelector(".slider-fill");
      const knob = item.querySelector(".slider-knob");

      if (fill) {
        fill.style.width = `${clamped}%`;
      }
      if (knob) {
        knob.style.left = `${clamped}%`;
      }
    });
  }

  function updateScrollState() {
    if (header) {
      header.classList.toggle("is-scrolled", window.scrollY > 24);
    }

    const scrollMarker = window.scrollY + window.innerHeight * 0.4;
    const atBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;

    if (atBottom && sections.length > 0) {
      setActiveNav(sections[sections.length - 1].id);
      return;
    }

    let currentId = sections[0]?.id || "home";
    for (const section of sections) {
      if (section.offsetTop <= scrollMarker) {
        currentId = section.id;
      }
    }
    setActiveNav(currentId);
  }

  function setupRevealObserver() {
    if (typeof IntersectionObserver !== "function") {
      revealElements.forEach((el) => el.classList.add("is-visible"));
      animateSkillSliders();
      return;
    }

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }
          entry.target.classList.add("is-visible");
          if (entry.target.closest("#resume")) {
            animateSkillSliders();
          }
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.14 }
    );

    revealElements.forEach((el) => revealObserver.observe(el));
  }

  function setupPortfolioFilters() {
    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const filter = btn.dataset.filter || "all";

        filterButtons.forEach((other) => {
          other.classList.toggle("is-active", other === btn);
        });

        projectCards.forEach((card) => {
          const category = card.dataset.category || "";
          const show = filter === "all" || category === filter;
          card.classList.toggle("is-hidden", !show);
        });
      });
    });
  }

  function setupMobileMenu() {
    if (!menuToggle || !primaryNav) {
      return;
    }

    const setMenuOpen = (isOpen) => {
      primaryNav.classList.toggle("is-open", isOpen);
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    };

    menuToggle.addEventListener("click", () => {
      const nextOpen = menuToggle.getAttribute("aria-expanded") !== "true";
      setMenuOpen(nextOpen);
    });

    navLinks.forEach((link) => {
      link.addEventListener("click", () => setMenuOpen(false));
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    });
  }

  function init() {
    window.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState, { passive: true });

    setupMobileMenu();
    setupRevealObserver();
    setupPortfolioFilters();
    updateScrollState();
  }

  init();
})();
