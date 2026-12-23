(() => {
  const rooms = ['entrance','projects','about','laboratory','links','terminal'];
  const labels = ['entrance','projects','about','laboratory','links','terminal'];
  const entry = document.querySelector('#entry');
  const world = document.querySelector('#world');
  const enterButton = document.querySelector('#enter-button');
  const map = document.querySelector('#room-map');
  const mapToggle = document.querySelector('#map-toggle');
  const mapClose = document.querySelector('#map-close');
  const panels = [...document.querySelectorAll('[data-room-panel]')];
  const mapLinks = [...document.querySelectorAll('.map-list a')];
  const projectGrid = document.querySelector('#project-grid');
  const dialog = document.querySelector('#project-dialog');
  const toast = document.querySelector('#toast');
  let activeRoom = 'entrance';
  let projects = [];
  let activeFilter = 'all';
  let toastTimer;
  renderDeviceDiagnostics();
  loadProfile();

  const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function renderDeviceDiagnostics() {
    const ua = navigator.userAgent || '';
    const browser = ua.includes('Edg/') ? 'Edge' : /CriOS/.test(ua) ? 'Chrome iOS' : /FxiOS/.test(ua) ? 'Firefox iOS' : ua.includes('Firefox/') ? 'Firefox' : ua.includes('Chrome/') ? 'Chrome' : ua.includes('Safari/') ? 'Safari' : 'Browser';
    const platform = /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Other';
    const set = (id, value) => { const node = document.getElementById(id); if (node) node.textContent = value; };
    const cores = Number(navigator.hardwareConcurrency);
    const memory = Number(navigator.deviceMemory);
    const dpr = Number(window.devicePixelRatio) || 1;
    const width = Number(screen.width) || 0;
    const height = Number(screen.height) || 0;
    let timezone = 'unknown';
    try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown'; } catch {}
    set('entry-cpu', cores > 0 ? cores + ' logical cores' : 'not exposed by browser');
    set('entry-memory', memory > 0 ? '≈ ' + memory + ' GB' : 'not exposed by browser');
    set('entry-resolution', Math.round(width * dpr) + ' × ' + Math.round(height * dpr) + ' px');
    set('entry-browser', browser + ' / ' + platform);
    set('entry-viewport', (window.innerWidth || 0) + ' × ' + (window.innerHeight || 0) + ' / ' + dpr + 'x');
    set('entry-locale', (navigator.language || 'unknown') + ' / ' + timezone);
    const state = document.querySelector('#diagnostic-state');
    if (state) state.innerHTML = '<i></i> READY';
  }
  async function loadProfile() {
    try {
      const response = await fetch('/api/profile', { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) return;
      const profile = await response.json();
      const setText = (id, value) => { const node = document.getElementById(id); if (node && value) node.textContent = value; };
      setText('profile-name', profile.displayName || 'k6r8');
      setText('profile-handle', '@' + (profile.username || 'k6r8'));
      setText('profile-badge', profile.badge || 'CODE');
      setText('profile-bio', profile.bio || '');
      setText('profile-status', profile.status || 'building things');
      setText('profile-location', profile.location || 'internet');
      setText('profile-focus', profile.focus || 'code / ideas / design');
      const avatar = document.getElementById('profile-avatar');
      const fallback = document.getElementById('profile-avatar-fallback');
      if (avatar && profile.avatar) {
        avatar.src = profile.avatar;
        avatar.hidden = false;
        if (fallback) fallback.hidden = true;
        avatar.addEventListener('error', () => { avatar.hidden = true; if (fallback) fallback.hidden = false; }, { once: true });
      }
      const tags = document.getElementById('profile-tags');
      if (tags && Array.isArray(profile.tags)) tags.innerHTML = profile.tags.map(tag => '<span>' + escapeHTML(tag) + '</span>').join('');
    } catch { /* use safe defaults when the public profile API is unavailable */ }
  }
  const categoryKey = project => {
    const value = (project.category || '') + ' ' + (project.tags || []).join(' ');
    if (/web|html|css|javascript|ui|frontend/i.test(value)) return 'web';
    if (/tool|discord|bot|desktop|automation|python|node|app/i.test(value)) return 'tools';
    return 'labs';
  };
  const showToast = message => {
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2200);
  };
  function enterSpace() {
    entry.classList.add('is-gone');
    world.classList.add('is-ready');
    world.setAttribute('aria-hidden','false');
    setTimeout(() => { entry.hidden = true; }, 900);
    if (!location.hash) history.replaceState(null,'','#entrance');
  }
  function navigate(room, updateHash = true) {
    if (!rooms.includes(room)) room = 'entrance';
    activeRoom = room;
    panels.forEach(panel => panel.classList.toggle('is-active', panel.dataset.roomPanel === room));
    mapLinks.forEach(link => {
      const current = link.dataset.room === room;
      link.classList.toggle('is-current', current);
      if (current) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
    });
    const index = rooms.indexOf(room);
    document.querySelector('#current-location').textContent = 'room ' + String(index + 1).padStart(2,'0') + ' / ' + room;
    document.querySelector('#room-counter').textContent = String(index + 1).padStart(2,'0') + ' / 06';
    const previousLabel = document.querySelector('#prev-room-label');
    const nextLabel = document.querySelector('#next-room-label');
    const previousButton = document.querySelector('#prev-room');
    const nextButton = document.querySelector('#next-room');
    previousButton.disabled = index === 0;
    nextButton.disabled = index === rooms.length - 1;
    previousLabel.textContent = index === 0 ? 'początek' : labels[index - 1];
    nextLabel.textContent = index === rooms.length - 1 ? 'koniec' : labels[index + 1];
    previousButton.setAttribute('aria-label', index === 0 ? 'jesteś na pierwszym pokoju' : 'wróć do pokoju ' + labels[index - 1]);
    nextButton.setAttribute('aria-label', index === rooms.length - 1 ? 'to ostatni pokój' : 'przejdź do pokoju ' + labels[index + 1]);
    closeMap();
    if (updateHash && location.hash !== '#' + room) history.pushState({room},'', '#' + room);
    document.querySelector('.room-stage').scrollTop = 0;
  }
  function openMap() {
    map.classList.add('is-open');
    mapToggle.setAttribute('aria-expanded','true');
    mapToggle.querySelector('b').textContent = '×';
  }
  function closeMap() {
    map.classList.remove('is-open');
    mapToggle.setAttribute('aria-expanded','false');
    mapToggle.querySelector('b').textContent = '＋';
  }
  enterButton.addEventListener('click', enterSpace);
  document.addEventListener('keydown', event => {
    if (!entry.classList.contains('is-gone') && (event.key === 'Enter' || event.key === ' ')) {
      if (event.target === enterButton) return;
      event.preventDefault(); enterSpace();
    }
    if (event.key === 'Escape') closeMap();
    if (event.altKey && event.key.toLowerCase() === 'm') { event.preventDefault(); map.classList.contains('is-open') ? closeMap() : openMap(); }
  });
  mapToggle.addEventListener('click', () => map.classList.contains('is-open') ? closeMap() : openMap());
  mapClose.addEventListener('click', closeMap);
  mapLinks.forEach(link => link.addEventListener('click', event => { event.preventDefault(); navigate(link.dataset.room); }));
  document.querySelectorAll('[data-go]').forEach(button => button.addEventListener('click', () => navigate(button.dataset.go)));
  document.querySelector('#prev-room').addEventListener('click', () => navigate(rooms[Math.max(0, rooms.indexOf(activeRoom) - 1)]));
  document.querySelector('#next-room').addEventListener('click', () => navigate(rooms[Math.min(rooms.length - 1, rooms.indexOf(activeRoom) + 1)]));
  document.querySelector('.wordmark').addEventListener('click', event => { event.preventDefault(); navigate('entrance'); });
  window.addEventListener('popstate', () => {
    if (!entry.classList.contains('is-gone')) enterSpace();
    navigate(location.hash.slice(1) || 'entrance', false);
  });
  window.addEventListener('hashchange', () => {
    const room = location.hash.slice(1);
    if (rooms.includes(room) && room !== activeRoom) {
      if (!entry.classList.contains('is-gone')) enterSpace();
      navigate(room, false);
    }
  });

  const coverMarkup = project => {
    const theme = 'blue';
    if (project.coverImage) return '<div class="project-visual theme-' + theme + '"><img src="' + escapeHTML(project.coverImage) + '" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"></div>';
    return '<div class="project-visual theme-' + theme + '"><div class="visual-topline"><span>' + escapeHTML(project.category || 'project') + '</span><span>k6r8 / ' + escapeHTML(project.year || '2026') + '</span></div><div class="visual-orb"></div><div class="visual-glyph">' + escapeHTML((project.title || 'k6').slice(0,2).toLowerCase()) + '</div></div>';
  };
  const cardMarkup = project => '<article class="project-card" tabindex="0" role="button" aria-label="otwórz opis projektu ' + escapeHTML(project.title) + '" data-project-id="' + escapeHTML(project.id) + '">' + coverMarkup(project) + '<div class="project-card-content"><div class="project-meta"><span>' + escapeHTML(project.category || 'project') + '</span><span class="project-state">' + escapeHTML(project.status || 'in progress') + '</span></div><div class="project-title-row"><h3 class="project-title">' + escapeHTML(project.title) + '</h3><span class="project-arrow">↗</span></div><p class="project-summary">' + escapeHTML(project.summary || '') + '</p><div class="project-tags">' + (project.tags || []).slice(0,3).map(tag => '<span class="project-tag">' + escapeHTML(tag) + '</span>').join('') + '</div></div></article>';
  function renderProjects() {
    const filtered = projects.filter(project => activeFilter === 'all' || categoryKey(project) === activeFilter);
    document.querySelector('#project-count').textContent = String(filtered.length).padStart(2,'0');
    document.querySelector('#all-project-count').textContent = String(projects.length).padStart(2,'0');
    projectGrid.innerHTML = filtered.length ? filtered.map(cardMarkup).join('') : '<p class="empty-projects">' + (projects.length ? 'no entries in this category yet.' : 'archive is waiting for its first entries.') + '</p>';
  }
  async function loadProjects() {
    try {
      const response = await fetch('/api/projects', {cache:'no-store',headers:{Accept:'application/json'}});
      if (!response.ok) throw new Error('request failed');
      projects = await response.json();
      renderProjects();
    } catch {
      projectGrid.innerHTML = '<p class="empty-projects">could not load the archive. try again in a moment.</p>';
      document.querySelector('#project-count').textContent = '—';
    }
  }
  function openProject(id) {
    const project = projects.find(item => item.id === id);
    if (!project) return;
    document.querySelector('#dialog-art').innerHTML = coverMarkup(project);
    document.querySelector('#dialog-category').textContent = (project.category || 'project') + ' / ' + (project.year || '');
    document.querySelector('#dialog-title').textContent = project.title;
    document.querySelector('#dialog-description').textContent = project.description || project.summary || '';
    document.querySelector('#dialog-tags').innerHTML = (project.tags || []).map(tag => '<span>' + escapeHTML(tag) + '</span>').join('');
    const links = [];
    if (project.url) links.push('<a class="dialog-link" href="' + escapeHTML(project.url) + '" target="_blank" rel="noreferrer">open project ↗</a>');
    if (project.github) links.push('<a class="dialog-link" href="' + escapeHTML(project.github) + '" target="_blank" rel="noreferrer">source code ↗</a>');
    document.querySelector('#dialog-links').innerHTML = links.join('');
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open','');
  }
  document.querySelectorAll('.filter-button').forEach(button => button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll('.filter-button').forEach(item => item.classList.toggle('is-active', item === button));
    renderProjects();
  }));
  projectGrid.addEventListener('click', event => {
    const card = event.target.closest('[data-project-id]');
    if (card) openProject(card.dataset.projectId);
  });
  projectGrid.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-project-id]')) {
      event.preventDefault(); openProject(event.target.dataset.projectId);
    }
  });
  document.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

  document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      document.querySelector('#copy-feedback').textContent = 'copied: ' + button.dataset.copy;
      showToast('discord username copied');
    } catch {
      document.querySelector('#copy-feedback').textContent = 'discord: ' + button.dataset.copy;
      showToast('discord: ' + button.dataset.copy);
    }
  }));

  const output = document.querySelector('#terminal-output');
  const input = document.querySelector('#terminal-input');
  const form = document.querySelector('#terminal-form');
  const print = (text, className = '') => {
    const line = document.createElement('p');
    if (className) line.className = className;
    line.textContent = text;
    output.appendChild(line);
    output.scrollTop = output.scrollHeight;
  };
  const commands = {
    help: () => ['available commands:', 'help       show this list', 'rooms      list all rooms', 'go <room>  enter a room', 'projects   open the project archive', 'about      about this space', 'clear      clear terminal'],
    rooms: () => rooms.map((room,index) => String(index + 1).padStart(2,'0') + '  ' + room),
    projects: () => { navigate('projects'); return ['opening room 02 / projects']; },
    about: () => { navigate('about'); return ['opening room 03 / about']; },
    clear: () => { output.innerHTML = ''; return []; }
  };
  form.addEventListener('submit', event => {
    event.preventDefault();
    const raw = input.value.trim();
    if (!raw) return;
    print('visitor@k6r8 ~ $ ' + raw);
    input.value = '';
    const [command, ...args] = raw.toLowerCase().split(/\s+/);
    if (commands[command]) commands[command]().forEach(line => print(line));
    else if (command === 'go') {
      const target = args.join(' ');
      const index = rooms.indexOf(target);
      if (index >= 0) { navigate(target); print('opening room ' + String(index + 1).padStart(2,'0') + ' / ' + target); }
      else print('unknown room. type "rooms" to see the directory.');
    } else print('command not found: ' + command + '. type "help" for available commands.');
  });
  function updateClock() {
    const now = new Date();
    document.querySelector('#world-clock').textContent = 'local time / ' + now.toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'});
  }
  updateClock();
  setInterval(updateClock,30000);
  const initialRoom = location.hash.slice(1);
  if (rooms.includes(initialRoom) && initialRoom !== 'entrance') {
    enterSpace(); navigate(initialRoom,false);
  } else navigate('entrance',false);
  loadProjects();
})();