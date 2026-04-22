(() => {
  'use strict';

  const STORAGE_KEY = 'taskly.tasks.v1';
  const THEME_KEY = 'taskly.theme';

  const CATEGORIES = {
    work:     { label: 'İş',        color: '#3b82f6' },
    personal: { label: 'Kişisel',   color: '#a855f7' },
    meeting:  { label: 'Toplantı',  color: '#06b6d4' },
    health:   { label: 'Sağlık',    color: '#10b981' },
    shopping: { label: 'Alışveriş', color: '#f59e0b' },
    other:    { label: 'Diğer',     color: '#64748b' },
  };

  const PRIORITIES = {
    urgent: { label: 'Acil',   weight: 4 },
    high:   { label: 'Yüksek', weight: 3 },
    medium: { label: 'Orta',   weight: 2 },
    low:    { label: 'Düşük',  weight: 1 },
  };

  const VIEW_TITLES = {
    all:       { title: 'Tüm Görevler',  subtitle: 'Tüm görevlerinizi tek bir yerden yönetin.' },
    today:     { title: 'Bugün',         subtitle: 'Bugün için planlanan görevler.' },
    upcoming:  { title: 'Yaklaşan',      subtitle: 'Önümüzdeki 7 gün içinde vadesi dolan görevler.' },
    overdue:   { title: 'Geciken',       subtitle: 'Son tarihi geçmiş ve hâlâ tamamlanmamış görevler.' },
    completed: { title: 'Tamamlanan',    subtitle: 'Tamamladığınız görevler.' },
  };

  const state = {
    tasks: [],
    filter: 'all',
    priorityFilter: 'all',
    categoryFilter: null,
    search: '',
    sort: 'created-desc',
  };

  // === Storage ===
  const loadTasks = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  };
  const saveTasks = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
  };

  // === Theme ===
  const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    const input = document.getElementById('theme-switch');
    if (input) input.checked = theme === 'dark';
  };
  const initTheme = () => {
    const saved = localStorage.getItem(THEME_KEY);
    const prefers = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    applyTheme(saved || prefers);
  };

  // === Helpers ===
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const todayStr = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString().slice(0, 10);
  };
  const isOverdue = (t) => !t.completed && t.due && t.due < todayStr();
  const isToday = (t) => t.due === todayStr();
  const isUpcoming = (t) => {
    if (!t.due || t.completed) return false;
    const today = todayStr();
    const in7 = new Date();
    in7.setDate(in7.getDate() + 7);
    const in7Str = in7.toISOString().slice(0, 10);
    return t.due >= today && t.due <= in7Str;
  };
  const formatDate = (iso) => {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const escapeHTML = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  // === Filtering & Sorting ===
  const matchesView = (t) => {
    switch (state.filter) {
      case 'today':     return isToday(t) && !t.completed;
      case 'upcoming':  return isUpcoming(t);
      case 'overdue':   return isOverdue(t);
      case 'completed': return t.completed;
      case 'all':
      default:          return true;
    }
  };
  const getFilteredTasks = () => {
    const q = state.search.trim().toLowerCase();
    let list = state.tasks.filter((t) => {
      if (!matchesView(t)) return false;
      if (state.priorityFilter !== 'all' && t.priority !== state.priorityFilter) return false;
      if (state.categoryFilter && t.category !== state.categoryFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.description || ''} ${(t.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    list.sort((a, b) => {
      switch (state.sort) {
        case 'created-asc':    return a.createdAt - b.createdAt;
        case 'due-asc':        return (a.due || '9999') .localeCompare(b.due || '9999');
        case 'priority-desc':  return PRIORITIES[b.priority].weight - PRIORITIES[a.priority].weight;
        case 'title-asc':      return a.title.localeCompare(b.title, 'tr');
        case 'created-desc':
        default:               return b.createdAt - a.createdAt;
      }
    });
    return list;
  };

  // === Rendering ===
  const renderNavCounts = () => {
    const counts = {
      all:       state.tasks.length,
      today:     state.tasks.filter((t) => isToday(t) && !t.completed).length,
      upcoming:  state.tasks.filter(isUpcoming).length,
      overdue:   state.tasks.filter(isOverdue).length,
      completed: state.tasks.filter((t) => t.completed).length,
    };
    document.querySelectorAll('.nav-count').forEach((el) => {
      const key = el.dataset.count;
      if (counts[key] != null) el.textContent = counts[key];
    });
    const overdueEl = document.querySelector('.nav-count[data-count="overdue"]');
    if (overdueEl) overdueEl.dataset.hasOverdue = counts.overdue > 0 ? 'true' : 'false';
  };

  const renderCategories = () => {
    const container = document.getElementById('category-list');
    const counts = {};
    Object.keys(CATEGORIES).forEach((k) => counts[k] = 0);
    state.tasks.forEach((t) => { if (counts[t.category] != null) counts[t.category]++; });

    container.innerHTML = Object.entries(CATEGORIES).map(([key, c]) => `
      <div class="category-item ${state.categoryFilter === key ? 'active' : ''}" data-category="${key}">
        <span class="category-dot" style="background:${c.color}"></span>
        <span>${c.label}</span>
        <span class="nav-count">${counts[key]}</span>
      </div>
    `).join('');

    container.querySelectorAll('.category-item').forEach((el) => {
      el.addEventListener('click', () => {
        const cat = el.dataset.category;
        state.categoryFilter = state.categoryFilter === cat ? null : cat;
        render();
      });
    });
  };

  const renderStats = () => {
    const total = state.tasks.length;
    const completed = state.tasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const overdue = state.tasks.filter(isOverdue).length;
    const percent = total ? Math.round((completed / total) * 100) : 0;

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-completed').textContent = completed;
    document.getElementById('stat-pending').textContent = pending;
    document.getElementById('stat-overdue').textContent = overdue;
    document.getElementById('progress-fill').style.width = percent + '%';
    document.getElementById('progress-text').textContent = percent + '%';
  };

  const renderViewTitle = () => {
    const { title, subtitle } = VIEW_TITLES[state.filter] || VIEW_TITLES.all;
    document.getElementById('view-title').textContent = title;
    document.getElementById('view-subtitle').textContent = subtitle;
  };

  const renderTask = (t) => {
    const cat = CATEGORIES[t.category] || CATEGORIES.other;
    const priority = PRIORITIES[t.priority] || PRIORITIES.medium;

    let dueBadge = '';
    if (t.due) {
      let cls = 'badge';
      if (isOverdue(t)) cls = 'badge badge-due-overdue';
      else if (isToday(t) && !t.completed) cls = 'badge badge-due-today';
      dueBadge = `<span class="${cls}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        ${formatDate(t.due)}${isOverdue(t) ? ' · Gecikti' : (isToday(t) && !t.completed ? ' · Bugün' : '')}
      </span>`;
    }

    const tagsHTML = (t.tags || []).map((tag) => `<span class="badge badge-tag">#${escapeHTML(tag)}</span>`).join('');

    return `
      <article class="task ${t.completed ? 'completed' : ''}" data-id="${t.id}" data-priority="${t.priority}">
        <button class="task-check" data-action="toggle" aria-label="Tamamlandı olarak işaretle">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </button>
        <div class="task-body">
          <h4 class="task-title">${escapeHTML(t.title)}</h4>
          ${t.description ? `<p class="task-desc">${escapeHTML(t.description)}</p>` : ''}
          <div class="task-meta">
            <span class="badge badge-priority-${t.priority}"><span class="dot dot-${t.priority}"></span>${priority.label}</span>
            <span class="badge" style="color:${cat.color};background:${cat.color}1f">
              <span class="category-dot" style="background:${cat.color}"></span>${cat.label}
            </span>
            ${dueBadge}
            ${tagsHTML}
          </div>
        </div>
        <div class="task-actions">
          <button class="icon-btn" data-action="edit" title="Düzenle" aria-label="Düzenle">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="icon-btn delete" data-action="delete" title="Sil" aria-label="Sil">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </article>
    `;
  };

  const renderTasks = () => {
    const list = getFilteredTasks();
    const container = document.getElementById('task-list');
    const empty = document.getElementById('empty-state');
    if (list.length === 0) {
      container.innerHTML = '';
      empty.hidden = false;
      const emptyTitle = empty.querySelector('h3');
      const emptyDesc = empty.querySelector('p');
      if (state.search) {
        emptyTitle.textContent = 'Sonuç bulunamadı';
        emptyDesc.textContent = `"${state.search}" için eşleşen görev yok.`;
      } else if (state.filter === 'completed') {
        emptyTitle.textContent = 'Henüz tamamlanmış görev yok';
        emptyDesc.textContent = 'Görevlerinizi tamamladıkça burada görünecek.';
      } else if (state.filter === 'overdue') {
        emptyTitle.textContent = 'Harika!';
        emptyDesc.textContent = 'Geciken göreviniz yok.';
      } else {
        emptyTitle.textContent = 'Henüz görev yok';
        emptyDesc.textContent = 'Yeni bir görev oluşturarak başlayın.';
      }
      return;
    }
    empty.hidden = true;
    container.innerHTML = list.map(renderTask).join('');
  };

  const render = () => {
    renderNavCounts();
    renderCategories();
    renderStats();
    renderViewTitle();
    renderTasks();
  };

  // === Task operations ===
  const addTask = (data) => {
    state.tasks.push({
      id: uid(),
      title: data.title.trim(),
      description: data.description.trim(),
      category: data.category,
      priority: data.priority,
      due: data.due || null,
      tags: data.tags,
      completed: false,
      createdAt: Date.now(),
    });
    saveTasks();
    render();
    toast('Görev eklendi');
  };

  const updateTask = (id, data) => {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    Object.assign(t, {
      title: data.title.trim(),
      description: data.description.trim(),
      category: data.category,
      priority: data.priority,
      due: data.due || null,
      tags: data.tags,
    });
    saveTasks();
    render();
    toast('Görev güncellendi');
  };

  const deleteTask = (id) => {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    saveTasks();
    render();
    toast('Görev silindi');
  };

  const toggleTask = (id) => {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    t.completed = !t.completed;
    t.completedAt = t.completed ? Date.now() : null;
    saveTasks();
    render();
  };

  // === Modal ===
  const modal = {
    backdrop: document.getElementById('modal-backdrop'),
    title:    document.getElementById('modal-title'),
    idInput:  document.getElementById('task-id'),
    titleIn:  document.getElementById('task-title'),
    desc:     document.getElementById('task-description'),
    cat:      document.getElementById('task-category'),
    prio:     document.getElementById('task-priority'),
    due:      document.getElementById('task-due'),
    tags:     document.getElementById('task-tags'),
  };

  const openModal = (task = null) => {
    modal.title.textContent = task ? 'Görevi Düzenle' : 'Yeni Görev';
    modal.idInput.value = task?.id || '';
    modal.titleIn.value = task?.title || '';
    modal.desc.value = task?.description || '';
    modal.cat.value = task?.category || 'work';
    modal.prio.value = task?.priority || 'medium';
    modal.due.value = task?.due || '';
    modal.tags.value = (task?.tags || []).join(', ');
    modal.backdrop.hidden = false;
    setTimeout(() => modal.titleIn.focus(), 50);
  };
  const closeModal = () => { modal.backdrop.hidden = true; };

  const saveFromModal = () => {
    const title = modal.titleIn.value.trim();
    if (!title) {
      modal.titleIn.focus();
      modal.titleIn.style.borderColor = 'var(--danger)';
      setTimeout(() => { modal.titleIn.style.borderColor = ''; }, 1400);
      return;
    }
    const data = {
      title,
      description: modal.desc.value,
      category: modal.cat.value,
      priority: modal.prio.value,
      due: modal.due.value,
      tags: modal.tags.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 8),
    };
    const id = modal.idInput.value;
    if (id) updateTask(id, data);
    else addTask(data);
    closeModal();
  };

  // === Toast ===
  let toastTimer = null;
  const toast = (msg) => {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2000);
  };

  // === Event wiring ===
  const wireEvents = () => {
    document.getElementById('new-task-btn').addEventListener('click', () => openModal());
    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('modal-save').addEventListener('click', saveFromModal);
    modal.backdrop.addEventListener('click', (e) => { if (e.target === modal.backdrop) closeModal(); });
    document.getElementById('task-form').addEventListener('submit', (e) => { e.preventDefault(); saveFromModal(); });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.backdrop.hidden) closeModal();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.getElementById('search-input').focus();
      }
    });

    // Sidebar nav
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.filter = btn.dataset.filter;
        state.categoryFilter = null;
        render();
      });
    });

    // Priority chips
    document.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        state.priorityFilter = chip.dataset.priority;
        renderTasks();
      });
    });

    // Sort
    document.getElementById('sort-select').addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderTasks();
    });

    // Search
    document.getElementById('search-input').addEventListener('input', (e) => {
      state.search = e.target.value;
      renderTasks();
    });

    // Clear completed
    document.getElementById('clear-completed-btn').addEventListener('click', () => {
      const count = state.tasks.filter((t) => t.completed).length;
      if (count === 0) { toast('Tamamlanmış görev yok'); return; }
      if (!confirm(`${count} tamamlanmış görev silinsin mi?`)) return;
      state.tasks = state.tasks.filter((t) => !t.completed);
      saveTasks();
      render();
      toast('Tamamlananlar temizlendi');
    });

    // Task actions (delegated)
    document.getElementById('task-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const taskEl = btn.closest('.task');
      const id = taskEl.dataset.id;
      const action = btn.dataset.action;
      if (action === 'toggle') toggleTask(id);
      else if (action === 'edit') {
        const t = state.tasks.find((x) => x.id === id);
        if (t) openModal(t);
      } else if (action === 'delete') {
        if (confirm('Bu görev silinsin mi?')) deleteTask(id);
      }
    });

    // Theme toggle
    document.getElementById('theme-switch').addEventListener('change', (e) => {
      const next = e.target.checked ? 'dark' : 'light';
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
    });
  };

  // === Seed demo data on first run ===
  const seedIfEmpty = () => {
    if (state.tasks.length > 0) return;
    const today = todayStr();
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    const next = tomorrow.toISOString().slice(0, 10);
    const later = new Date(); later.setDate(later.getDate() + 4);
    const laterStr = later.toISOString().slice(0, 10);

    state.tasks = [
      { id: uid(), title: 'Q2 stratejisi sunumu', description: 'Yönetim kurulu için slayt taslağı hazırla ve CFO ile gözden geçir.', category: 'work', priority: 'high', due: next, tags: ['q2', 'sunum'], completed: false, createdAt: Date.now() - 300000 },
      { id: uid(), title: 'Haftalık ekip toplantısı', description: 'Sprint retrospektifi + sprint planlaması.', category: 'meeting', priority: 'medium', due: today, tags: ['sprint'], completed: false, createdAt: Date.now() - 200000 },
      { id: uid(), title: 'Performans raporu tamamla', description: '', category: 'work', priority: 'urgent', due: today, tags: ['rapor'], completed: false, createdAt: Date.now() - 100000 },
      { id: uid(), title: 'Spor salonuna git', description: '', category: 'health', priority: 'low', due: laterStr, tags: [], completed: false, createdAt: Date.now() - 50000 },
      { id: uid(), title: 'E-posta kutusunu temizle', description: '', category: 'personal', priority: 'low', due: null, tags: [], completed: true, createdAt: Date.now() - 400000 },
    ];
    saveTasks();
  };

  // === Init ===
  const init = () => {
    initTheme();
    state.tasks = loadTasks();
    seedIfEmpty();
    wireEvents();
    render();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
