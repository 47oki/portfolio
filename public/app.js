(() => {
  const grid = document.querySelector('#project-grid');
  const count = document.querySelector('#project-count');
  const filters = [...document.querySelectorAll('.filter-button')];
  const dialog = document.querySelector('#project-dialog');
  const toast = document.querySelector('#toast');
  let projects = [];
  let activeFilter = 'all';
  let toastTimer;

  const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const categoryKey = (project) => {
    const haystack = `${project.category || ''} ${(project.tags || []).join(' ')}`.toLowerCase();
    if (/web|html|css|javascript|ui|frontend/.test(haystack)) return 'web';
    if (/tool|discord|bot|desktop|automation|python|node|app/.test(haystack)) return 'tools';
    return 'labs';
  };
  const coverMarkup = (project, dialogMode = false) => {
    const theme = ['lime', 'blue', 'violet', 'orange'].includes(project.theme) ? project.theme : 'lime';
    if (project.coverImage) {
      return `<div class="project-visual theme-${theme}${dialogMode ? ' dialog-cover' : ''}"><img src="${escapeHTML(project.coverImage)}" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"></div>`;
    }
    const label = escapeHTML(project.category || 'projekt');
    const glyph = escapeHTML((project.title || 'k6r8').slice(0, 2).toLowerCase());
    return `<div class="project-visual theme-${theme}"><div class="visual-topline"><span>${label}</span><span class="visual-index">k6r8 / ${escapeHTML(String(project.year || '2026'))}</span></div><div class="mini-browser"><div class="mini-browser-top"><i></i><i></i><i></i><span></span></div><div class="mini-layout"><div class="mini-sidebar"><span></span><span></span><span></span><span></span><span></span></div><div class="mini-content"><span class="mini-label">${escapeHTML(project.slug || 'new-project')}</span><span class="mini-heading"></span><span class="mini-heading small"></span><div class="mini-cards"><span></span><span></span><span></span></div></div></div></div><div class="visual-orb"></div><div class="visual-glyph">${glyph}</div></div>`;
  };
  const cardMarkup = (project, index) => `<article class="project-card${project.featured ? ' is-featured' : ''}" tabindex="0" role="button" aria-label="Otwórz opis projektu ${escapeHTML(project.title)}" data-project-id="${escapeHTML(project.id)}" data-category="${categoryKey(project)}">${coverMarkup(project)}<div class="project-card-content">${project.featured ? '<div class="project-featured-label"><span>✳</span> wyróżniony projekt</div>' : ''}<div class="project-meta"><span class="project-category">${escapeHTML(project.category || 'projekt')}</span><span class="project-state">${escapeHTML(project.status || 'w rozwoju')}</span></div><div class="project-title-row"><h3 class="project-title">${escapeHTML(project.title)}</h3><span class="project-arrow" aria-hidden="true">↗</span></div><p class="project-summary">${escapeHTML(project.summary || '')}</p><div class="project-tags">${(project.tags || []).slice(0, 4).map((tag) => `<span class="project-tag">${escapeHTML(tag)}</span>`).join('')}</div></div></article>`;

  function renderProjects() {
    const filtered = projects.filter((project) => activeFilter === 'all' || categoryKey(project) === activeFilter);
    count.textContent = String(filtered.length).padStart(2, '0');
    const allCount = document.querySelector('#all-project-count');
    if (allCount) allCount.textContent = String(projects.length).padStart(2, '0');
    if (!filtered.length) {
      grid.innerHTML = `<div class="empty-projects">${projects.length ? 'w tej kategorii jeszcze nic nie ma.' : 'portfolio dopiero nabiera kształtu. nowe projekty pojawią się tutaj.'}</div>`;
      return;
    }
    grid.innerHTML = filtered.map(cardMarkup).join('');
  }

  async function loadProjects() {
    try {
      const response = await fetch('/api/projects', { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Błąd pobierania');
      projects = await response.json();
      renderProjects();
    } catch {
      grid.innerHTML = '<div class="empty-projects">nie udało się pobrać projektów. odśwież stronę za chwilę.</div>';
      count.textContent = '—';
    }
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2400);
  }

  function openProject(id) {
    const project = projects.find((item) => item.id === id);
    if (!project) return;
    const art = document.querySelector('#dialog-art');
    art.innerHTML = coverMarkup(project).replace('project-visual', 'project-visual dialog-visual');
    document.querySelector('#dialog-category').textContent = `${project.category || 'projekt'} / ${project.year || ''}`;
    document.querySelector('#dialog-title').textContent = project.title;
    document.querySelector('#dialog-description').textContent = project.description || project.summary || '';
    document.querySelector('#dialog-tags').innerHTML = (project.tags || []).map((tag) => `<span>${escapeHTML(tag)}</span>`).join('');
    const links = [];
    if (project.url) links.push(`<a class="dialog-link" href="${escapeHTML(project.url)}" target="_blank" rel="noreferrer">otwórz projekt ↗</a>`);
    if (project.github) links.push(`<a class="dialog-link" href="${escapeHTML(project.github)}" target="_blank" rel="noreferrer">zobacz kod ↗</a>`);
    document.querySelector('#dialog-links').innerHTML = links.join('');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  filters.forEach((button) => button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;
    filters.forEach((item) => item.classList.toggle('is-active', item === button));
    renderProjects();
  }));
  grid.addEventListener('click', (event) => {
    const card = event.target.closest('[data-project-id]');
    if (card) openProject(card.dataset.projectId);
  });
  grid.addEventListener('keydown', (event) => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-project-id]')) {
      event.preventDefault();
      openProject(event.target.dataset.projectId);
    }
  });
  document.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });

  document.querySelectorAll('[data-copy]').forEach((button) => button.addEventListener('click', async () => {
    const value = button.dataset.copy;
    try {
      await navigator.clipboard.writeText(value);
      document.querySelector('#copy-feedback').textContent = `skopiowano nick discord: ${value}`;
      showToast('nick discord skopiowany');
    } catch {
      document.querySelector('#copy-feedback').textContent = `nick discord: ${value}`;
      showToast(`discord: ${value}`);
    }
  }));

  const navToggle = document.querySelector('.mobile-menu-toggle');
  const nav = document.querySelector('.desktop-nav');
  navToggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Zamknij menu' : 'Otwórz menu');
  });
  nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
    nav.classList.remove('is-open');
    navToggle.setAttribute('aria-expanded', 'false');
  }));

  const revealObserver = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 }) : null;
  document.querySelectorAll('.reveal').forEach((node) => revealObserver ? revealObserver.observe(node) : node.classList.add('is-visible'));
  const glow = document.querySelector('.pointer-glow');
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', (event) => {
      glow.style.left = `${event.clientX}px`;
      glow.style.top = `${event.clientY}px`;
      glow.style.opacity = '1';
    }, { passive: true });
  }
  document.querySelector('#year').textContent = new Date().getFullYear();
  loadProjects();
})();
