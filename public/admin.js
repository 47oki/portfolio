(() => {
  const loginView = document.querySelector('#login-view');
  const dashboardView = document.querySelector('#dashboard-view');
  const loginForm = document.querySelector('#login-form');
  const loginMessage = document.querySelector('#login-message');
  const editor = document.querySelector('#editor-dialog');
  const projectForm = document.querySelector('#project-form');
  const projectList = document.querySelector('#project-list');
  const editorMessage = document.querySelector('#editor-message');
  const toast = document.querySelector('#admin-toast');
  let projects = [];
  let toastTimer;
  let saving = false;
  let profile = null;

  const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const pad = (value) => String(value).padStart(2, '0');
  const shortDate = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
  };
  function flash(message) {
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
  }
  async function request(url, options = {}) {
    const response = await fetch(url, { credentials: 'same-origin', ...options });
    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : {};
    if (!response.ok) {
      const error = new Error(data.error || `Błąd serwera (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return data;
  }
  function showLogin() {
    loginView.hidden = false;
    dashboardView.hidden = true;
  }
  function showDashboard() {
    loginView.hidden = true;
    dashboardView.hidden = false;
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    loginMessage.textContent = '';
    const button = loginForm.querySelector('button[type="submit"]');
    const password = document.querySelector('#password').value;
    button.disabled = true;
    try {
      await request('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
      showDashboard();
      await Promise.all([loadProjects(), loadProfile()]);
    } catch (error) {
      loginMessage.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

  async function loadProjects() {
    projectList.innerHTML = '<div class="admin-loading">pobieranie projektów...</div>';
    try {
      projects = await request('/api/admin/projects');
      renderProjects();
    } catch (error) {
      if (error.status === 401) showLogin();
      projectList.innerHTML = `<div class="admin-loading">${escapeHTML(error.message)}</div>`;
    }
  }

  async function loadProfile() {
    try {
      profile = await request('/api/admin/profile');
      document.querySelector('#profile-display-name').value = profile.displayName || '';
      document.querySelector('#profile-username').value = profile.username || '';
      document.querySelector('#profile-badge-input').value = profile.badge || '';
      document.querySelector('#profile-bio-input').value = profile.bio || '';
      document.querySelector('#profile-status-input').value = profile.status || '';
      document.querySelector('#profile-location-input').value = profile.location || '';
      document.querySelector('#profile-focus-input').value = profile.focus || '';
      document.querySelector('#profile-tags-input').value = (profile.tags || []).join(', ');
      document.querySelector('#profile-avatar-url').value = profile.avatar && !profile.avatar.startsWith('/uploads/') ? profile.avatar : '';
      const preview = document.querySelector('#profile-current-avatar');
      if (profile.avatar) { preview.hidden = false; preview.innerHTML = 'aktualny avatar <img src="' + escapeHTML(profile.avatar) + '" alt="podgląd avataru">'; }
      else { preview.hidden = true; preview.textContent = ''; }
    } catch (error) { if (error.status === 401) showLogin(); else flash(error.message); }
  }

  function renderProjects() {
    const query = document.querySelector('#project-search').value.trim().toLowerCase();
    const visibility = document.querySelector('#visibility-filter').value;
    const filtered = projects.filter((project) => {
      const matchesText = `${project.title} ${project.category} ${(project.tags || []).join(' ')}`.toLowerCase().includes(query);
      const matchesVisibility = visibility === 'all' || (visibility === 'published' ? project.published : !project.published);
      return matchesText && matchesVisibility;
    });
    const published = projects.filter((project) => project.published).length;
    document.querySelector('#stat-total').textContent = pad(projects.length);
    document.querySelector('#stat-published').textContent = pad(published);
    document.querySelector('#stat-drafts').textContent = pad(projects.length - published);
    document.querySelector('#sidebar-count').textContent = pad(projects.length);
    document.querySelector('#project-panel-count').textContent = pad(projects.length);
    if (!filtered.length) {
      projectList.innerHTML = `<div class="admin-loading">${projects.length ? 'brak projektów pasujących do filtrów.' : 'portfolio jest puste. dodaj pierwszy projekt.'}</div>`;
      return;
    }
    projectList.innerHTML = filtered.map((project) => {
      const thumb = project.coverImage
        ? `<span class="project-thumb"><img src="${escapeHTML(project.coverImage)}" alt=""></span>`
        : `<span class="project-thumb">${escapeHTML((project.title || 'k6').slice(0, 2).toLowerCase())}</span>`;
      return `<article class="project-row"><div class="project-main">${thumb}<div class="project-main-copy"><strong>${escapeHTML(project.title)}</strong><small>${escapeHTML(project.category || 'projekt')} · ${(project.tags || []).slice(0, 3).map(escapeHTML).join(' / ')}</small></div></div><span class="row-status ${project.published ? '' : 'is-draft'}">${project.published ? 'opublikowany' : 'szkic'}</span><span class="row-updated">${shortDate(project.updatedAt)}</span><div class="row-actions"><button class="icon-button" type="button" data-edit="${escapeHTML(project.id)}" aria-label="Edytuj projekt ${escapeHTML(project.title)}" title="Edytuj">↗</button><button class="icon-button delete" type="button" data-delete="${escapeHTML(project.id)}" aria-label="Usuń projekt ${escapeHTML(project.title)}" title="Usuń">×</button></div></article>`;
    }).join('');
  }

  function setField(id, value) {
    const field = document.querySelector(`#${id}`);
    if (field) field.value = value ?? '';
  }
  function openEditor(project = null) {
    projectForm.reset();
    editorMessage.textContent = '';
    document.querySelector('#field-id').value = project?.id || '';
    document.querySelector('#editor-eyebrow').textContent = project ? 'CONTENT / EDIT ENTRY' : 'CONTENT / NEW ENTRY';
    document.querySelector('#editor-title').innerHTML = project ? 'edytuj projekt<span>.</span>' : 'nowy projekt<span>.</span>';
    setField('field-title', project?.title || '');
    setField('field-category', project?.category || 'web design');
    setField('field-status', project?.status || 'w budowie');
    setField('field-summary', project?.summary || '');
    setField('field-description', project?.description || '');
    setField('field-tags', (project?.tags || []).join(', '));
    setField('field-year', project?.year || new Date().getFullYear());
    setField('field-theme', project?.theme || 'blue');
    setField('field-image-url', project?.coverImage && !project.coverImage.startsWith('/uploads/') ? project.coverImage : '');
    setField('field-url', project?.url || '');
    setField('field-github', project?.github || '');
    document.querySelector('#field-featured').checked = Boolean(project?.featured);
    document.querySelector('#field-published').checked = project ? Boolean(project.published) : true;
    const currentImage = document.querySelector('#current-image');
    if (project?.coverImage) {
      currentImage.hidden = false;
      currentImage.innerHTML = `aktualny obraz <img src="${escapeHTML(project.coverImage)}" alt="Podgląd aktualnego obrazu">`;
    } else {
      currentImage.hidden = true;
      currentImage.textContent = '';
    }
    document.querySelector('#field-image').value = '';
    if (typeof editor.showModal === 'function') editor.showModal();
    else editor.setAttribute('open', '');
    document.querySelector('#field-title').focus();
  }

  const profileDialog = document.querySelector('#profile-dialog');
  document.querySelector('#edit-profile').addEventListener('click', async () => { await loadProfile(); profileDialog.showModal(); });
  document.querySelector('#profile-editor-close').addEventListener('click', () => profileDialog.close());
  document.querySelector('#profile-cancel').addEventListener('click', () => profileDialog.close());
  profileDialog.addEventListener('click', event => { if (event.target === profileDialog) profileDialog.close(); });
  document.querySelector('#profile-preview').addEventListener('click', () => window.open('/#entrance', '_blank', 'noopener'));
  document.querySelector('#profile-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = document.querySelector('#save-profile');
    const message = document.querySelector('#profile-message');
    button.disabled = true; message.textContent = '';
    const data = new FormData(form);
    try {
      profile = await request('/api/admin/profile', { method: 'PUT', body: data });
      profileDialog.close(); flash('profil został zapisany');
    } catch (error) { message.textContent = error.message; }
    finally { button.disabled = false; }
  });
  document.querySelector('#add-project').addEventListener('click', () => openEditor());
  document.querySelector('#editor-close').addEventListener('click', () => editor.close());
  document.querySelector('#cancel-editor').addEventListener('click', () => editor.close());
  editor.addEventListener('click', (event) => { if (event.target === editor) editor.close(); });
  projectList.addEventListener('click', async (event) => {
    const editButton = event.target.closest('[data-edit]');
    const deleteButton = event.target.closest('[data-delete]');
    if (editButton) {
      const project = projects.find((item) => item.id === editButton.dataset.edit);
      if (project) openEditor(project);
    }
    if (deleteButton) {
      const project = projects.find((item) => item.id === deleteButton.dataset.delete);
      if (!project || !window.confirm(`Usunąć projekt „${project.title}”? Tej operacji nie można cofnąć.`)) return;
      deleteButton.disabled = true;
      try {
        await request(`/api/admin/projects/${encodeURIComponent(project.id)}`, { method: 'DELETE' });
        await loadProjects();
        flash('projekt został usunięty');
      } catch (error) {
        flash(error.message);
        deleteButton.disabled = false;
      }
    }
  });
  document.querySelector('#project-search').addEventListener('input', renderProjects);
  document.querySelector('#visibility-filter').addEventListener('change', renderProjects);

  projectForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (saving) return;
    saving = true;
    editorMessage.textContent = '';
    const saveButton = document.querySelector('#save-project');
    const saveLabel = saveButton.querySelector('span');
    const originalSaveLabel = saveLabel?.textContent || 'zapisz projekt';
    saveButton.disabled = true;
    saveButton.setAttribute('aria-busy', 'true');
    if (saveLabel) saveLabel.textContent = 'zapisywanie...';
    const data = new FormData(projectForm);
    const id = data.get('id');
    if (!data.get('year')) data.set('year', String(new Date().getFullYear()));
    if (!data.get('theme')) data.set('theme', 'blue');
    data.set('featured', document.querySelector('#field-featured').checked ? 'true' : 'false');
    data.set('published', document.querySelector('#field-published').checked ? 'true' : 'false');
    try {
      await request(id ? `/api/admin/projects/${encodeURIComponent(id)}` : '/api/admin/projects', { method: id ? 'PUT' : 'POST', body: data });
      editor.close();
      await loadProjects();
      flash(id ? 'zmiany zapisane' : 'projekt dodany');
    } catch (error) {
      editorMessage.textContent = error.message;
    } finally {
      saving = false;
      saveButton.disabled = false;
      saveButton.removeAttribute('aria-busy');
      if (saveLabel) saveLabel.textContent = originalSaveLabel;
    }
  });

  // Ctrl/Cmd+S zapisuje formularz. Ctrl/Cmd+A pozostaje natywnym zaznaczaniem tekstu.
  document.addEventListener('keydown', (event) => {
    const isSaveShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's';
    if (!isSaveShortcut || !editor.open) return;
    event.preventDefault();
    if (!saving) projectForm.requestSubmit();
  });

  async function logout() {
    try { await request('/api/logout', { method: 'POST' }); } catch { /* cookie may already be expired */ }
    projects = [];
    if (editor.open) editor.close();
    showLogin();
    document.querySelector('#password').value = '';
    loginMessage.textContent = '';
    flash('wylogowano');
  }
  document.querySelector('#logout-button').addEventListener('click', logout);
  document.querySelector('#topbar-logout').addEventListener('click', logout);

  // Keep the displayed date correct instead of relying on a hard-coded day.
  const now = new Date();
  document.querySelector('.dashboard-heading .admin-eyebrow').innerHTML = `${new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now)} <span class="heading-slash">/</span> dashboard`;

  request('/api/me').then(async () => {
    showDashboard();
    await Promise.all([loadProjects(), loadProfile()]);
  }).catch(() => showLogin());
})();
