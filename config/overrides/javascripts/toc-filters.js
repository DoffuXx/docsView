(() => {
  const seenKey = `markdownlive:seen:${location.host}`;
  const modeKey = `markdownlive:toc-filter:${location.host}`;
  const modes = [
    ['seen', 'Seen', 'Latest seen'],
    ['edited', 'Edited', 'Latest edited'],
    ['created', 'Created', 'Latest created']
  ];
  let catalogPromise;

  function readSeen() {
    try { return JSON.parse(localStorage.getItem(seenKey) || '[]'); }
    catch (_) { return []; }
  }

  function readMode() {
    const value = localStorage.getItem(modeKey);
    return value === null ? 'edited' : (modes.some(([id]) => id === value) || value === '' ? value : 'edited');
  }

  function pageTitle() {
    const heading = document.querySelector('.md-content h1');
    if (!heading) return document.title.replace(/\s+[-–—].*$/, '').trim();
    const copy = heading.cloneNode(true);
    copy.querySelectorAll('.headerlink').forEach(node => node.remove());
    return copy.textContent.trim();
  }

  function remember() {
    const path = location.pathname;
    const items = readSeen().filter(item => item.path !== path);
    items.unshift({ path, title: pageTitle() || path, at: Date.now() });
    localStorage.setItem(seenKey, JSON.stringify(items.slice(0, 12)));
  }

  function ago(ms) {
    const seconds = Math.max(0, (Date.now() - ms) / 1000);
    if (seconds < 60) return 'just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  }

  function loadCatalog() {
    catalogPromise ||= fetch('/pages.json').then(response => {
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    });
    return catalogPromise;
  }

  function hrefFor(url) {
    return new URL(url, `${location.origin}/`).href;
  }

  function renderList(list, mode) {
    list.replaceChildren();
    if (!mode) {
      list.hidden = true;
      return;
    }
    list.hidden = false;
    const note = document.createElement('li');
    note.className = 'ml-toc-filters__empty';
    note.textContent = 'Loading…';
    list.append(note);

    const finish = rows => {
      list.replaceChildren();
      if (!rows.length) {
        const empty = document.createElement('li');
        empty.className = 'ml-toc-filters__empty';
        empty.textContent = mode === 'seen' ? 'No pages opened in this browser yet' : 'No pages';
        list.append(empty);
        return;
      }
      rows.slice(0, 8).forEach(row => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = row.href;
        link.textContent = row.title;
        if (new URL(row.href).pathname === location.pathname) link.setAttribute('aria-current', 'page');
        const meta = document.createElement('span');
        meta.className = 'ml-toc-filters__meta';
        meta.textContent = ago(row.at);
        item.append(link, meta);
        list.append(item);
      });
    };

    if (mode === 'seen') {
      finish(readSeen().map(item => ({ title: item.title, href: item.path, at: item.at })));
      return;
    }
    loadCatalog().then(pages => {
      const key = mode === 'created' ? 'created' : 'edited';
      const rows = [...pages]
        .sort((a, b) => b[key] - a[key])
        .map(page => ({ title: page.title, href: hrefFor(page.url), at: page[key] }));
      finish(rows);
    }).catch(() => {
      list.replaceChildren();
      const empty = document.createElement('li');
      empty.className = 'ml-toc-filters__empty';
      empty.textContent = 'Page list unavailable';
      list.append(empty);
    });
  }

  function mount() {
    const inner = document.querySelector('.md-sidebar--secondary .md-sidebar__inner');
    if (!inner) return;
    remember();
    let box = inner.querySelector(':scope > .ml-toc-filters');
    if (!box) {
      box = document.createElement('div');
      box.className = 'ml-toc-filters';
      const bar = document.createElement('div');
      bar.className = 'ml-toc-filters__bar';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Page lists');
      modes.forEach(([id, label, full]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ml-toc-filter';
        button.dataset.mode = id;
        button.textContent = label;
        button.title = full;
        button.addEventListener('click', () => {
          const next = readMode() === id ? '' : id;
          localStorage.setItem(modeKey, next);
          mount();
        });
        bar.append(button);
      });
      const list = document.createElement('ul');
      list.className = 'ml-toc-filters__list';
      box.append(bar, list);
      inner.append(box);
    }
    const mode = readMode();
    box.querySelectorAll('.ml-toc-filter').forEach(button => {
      const on = button.dataset.mode === mode;
      button.setAttribute('aria-pressed', String(on));
    });
    renderList(box.querySelector('.ml-toc-filters__list'), mode);
  }

  if (typeof document$ !== 'undefined') document$.subscribe(mount);
  else document.addEventListener('DOMContentLoaded', mount);
})();
