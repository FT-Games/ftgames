/**
 * game-favourites.js
 * Saved-favourites star button, dropdown, and switch-game confirmation
 * for FT Games play pages.
 *
 * Favourites are stored by games.html:
 *   localStorage['ftgames:favorites']   -> JSON array of game hrefs
 *   localStorage['ftgames:gameCatalog'] -> JSON map of href -> { title, thumbnail, ... }
 *
 * Drop <script src="/game-favourites.js"></script> before </body> on every game page.
 */
(function () {
  var STORAGE_KEY = 'ftgames:favorites';
  var CATALOG_KEY = 'ftgames:gameCatalog';
  var STYLE_ID = 'ft-game-favourites-style';
  var ROOT_ID = 'ft-game-favourites';

  var pendingHref = null;
  var dropdownOpen = false;
  var modalOpen = false;

  function getFavorites() {
    try {
      var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(parsed)
        ? parsed.filter(function (id) { return typeof id === 'string' && id; })
        : [];
    } catch (e) {
      return [];
    }
  }

  function getCatalog() {
    try {
      var parsed = JSON.parse(localStorage.getItem(CATALOG_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function fallbackTitle(id) {
    return String(id || '')
      .replace(/^\//, '')
      .replace(/\/index\.html$/i, '')
      .replace(/\/instructions$/i, '')
      .replace(/\/$/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, function (letter) { return letter.toUpperCase(); })
      .trim() || 'Game';
  }

  function normalizePath(value) {
    var path = String(value || '');
    try {
      if (/^https?:\/\//i.test(path)) {
        path = new URL(path, window.location.origin).pathname;
      }
    } catch (e) {}
    path = path.split('#')[0].split('?')[0];
    path = path.replace(/\/index\.html$/i, '');
    path = path.replace(/\/+$/, '');
    return path || '/';
  }

  function isCurrentGame(href) {
    return normalizePath(href) === normalizePath(window.location.pathname);
  }

  function resolveThumbnail(src) {
    var value = String(src || '').trim();
    if (!value) return '';
    if (/^(https?:)?\/\//i.test(value) || value.startsWith('data:') || value.startsWith('/')) {
      return value;
    }
    return '/' + value.replace(/^\.\//, '');
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '#ft-game-favourites {',
      '  position: fixed;',
      '  top: 10px;',
      '  right: 118px;',
      '  z-index: 10000000001;',
      '  font-family: Arial, sans-serif;',
      '}',
      '#ft-favourites-button {',
      '  position: relative;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  min-width: 44px;',
      '  height: 42px;',
      '  padding: 0 12px;',
      '  box-sizing: border-box;',
      '  background: rgba(20,20,30,.92);',
      '  border: 2px solid #00e5ff;',
      '  border-radius: 14px;',
      '  color: #fff !important;',
      '  font: 700 18px Arial, sans-serif !important;',
      '  line-height: 1;',
      '  cursor: pointer;',
      '  box-shadow: 0 0 10px rgba(0,229,255,.35), inset 0 0 8px rgba(0,229,255,.15);',
      '  transition: .25s ease;',
      '  user-select: none;',
      '}',
      '#ft-favourites-button:hover,',
      '#ft-favourites-button[aria-expanded="true"] {',
      '  background: linear-gradient(90deg,#00e5ff,#00ff99);',
      '  color: #000 !important;',
      '  box-shadow: 0 0 18px rgba(0,255,170,.45);',
      '  transform: translateY(-2px);',
      '}',
      '#ft-favourites-dropdown {',
      '  position: absolute;',
      '  top: calc(100% + 10px);',
      '  right: 0;',
      '  width: min(280px, calc(100vw - 24px));',
      '  max-height: min(360px, calc(100vh - 80px));',
      '  overflow: auto;',
      '  padding: 10px;',
      '  background: rgba(20,20,30,.96);',
      '  border: 2px solid #00e5ff;',
      '  border-radius: 14px;',
      '  box-shadow: 0 0 18px rgba(0,229,255,.28), 0 16px 36px rgba(0,0,0,.45);',
      '  color: #fff;',
      '  z-index: 10000000002;',
      '}',
      '#ft-favourites-dropdown[hidden],',
      '#ft-favourites-overlay[hidden],',
      '#ft-favourites-modal[hidden] {',
      '  display: none !important;',
      '}',
      '#ft-favourites-dropdown h2 {',
      '  margin: 0 0 8px;',
      '  padding: 2px 4px 8px;',
      '  border-bottom: 1px solid rgba(0,229,255,.25);',
      '  font: 800 14px Arial, sans-serif;',
      '  letter-spacing: .2px;',
      '  color: #fff;',
      '}',
      '.ft-favourites-empty {',
      '  margin: 8px 4px 4px;',
      '  color: #d7f7ff;',
      '  font: 600 13px/1.45 Arial, sans-serif;',
      '  text-align: center;',
      '}',
      '.ft-favourites-list {',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 6px;',
      '}',
      '.ft-favourite-item {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 10px;',
      '  width: 100%;',
      '  padding: 8px;',
      '  border: 1px solid rgba(255,255,255,.08);',
      '  border-radius: 10px;',
      '  background: rgba(255,255,255,.04);',
      '  color: #fff !important;',
      '  text-align: left;',
      '  text-decoration: none !important;',
      '  cursor: pointer;',
      '  font: 700 13px Arial, sans-serif;',
      '  transition: .18s ease;',
      '}',
      '.ft-favourite-item:hover,',
      '.ft-favourite-item:focus {',
      '  outline: none;',
      '  border-color: rgba(0,229,255,.7);',
      '  background: rgba(0,229,255,.12);',
      '}',
      '.ft-favourite-item.is-current {',
      '  border-color: rgba(0,255,153,.55);',
      '  background: rgba(0,255,153,.1);',
      '}',
      '.ft-favourite-thumb,',
      '.ft-favourite-fallback {',
      '  width: 40px;',
      '  height: 40px;',
      '  flex: 0 0 40px;',
      '  border-radius: 8px;',
      '  object-fit: cover;',
      '  background: #24242b;',
      '}',
      '.ft-favourite-fallback {',
      '  display: grid;',
      '  place-items: center;',
      '  background: linear-gradient(135deg,#00aabf,#00ff99);',
      '  color: #041016;',
      '  font-size: 18px;',
      '}',
      '.ft-favourite-name {',
      '  min-width: 0;',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '  white-space: nowrap;',
      '}',
      '#ft-favourites-overlay {',
      '  position: fixed;',
      '  inset: 0;',
      '  background: transparent;',
      '  z-index: 10000000000;',
      '}',
      '#ft-favourites-modal {',
      '  position: fixed;',
      '  inset: 0;',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  padding: 20px;',
      '  background: rgba(0,0,0,.62);',
      '  z-index: 10000000003;',
      '}',
      '#ft-favourites-modal .ft-favourites-dialog {',
      '  width: min(420px, 100%);',
      '  padding: 22px 20px 18px;',
      '  background: rgba(20,20,30,.96);',
      '  border: 2px solid #00e5ff;',
      '  border-radius: 16px;',
      '  box-shadow: 0 0 22px rgba(0,229,255,.3), 0 18px 40px rgba(0,0,0,.5);',
      '  color: #fff;',
      '  text-align: center;',
      '}',
      '#ft-favourites-modal h2 {',
      '  margin: 0 0 10px;',
      '  font: 800 22px Arial, sans-serif;',
      '  color: #fff;',
      '}',
      '#ft-favourites-modal p {',
      '  margin: 0 0 18px;',
      '  font: 600 15px/1.45 Arial, sans-serif;',
      '  color: #e8fbff;',
      '}',
      '.ft-favourites-actions {',
      '  display: flex;',
      '  gap: 10px;',
      '  justify-content: center;',
      '  flex-wrap: wrap;',
      '}',
      '#ft-favourites-modal button {',
      '  min-width: 120px;',
      '  padding: 10px 16px;',
      '  border-radius: 14px;',
      '  border: 2px solid #00e5ff;',
      '  background: rgba(20,20,30,.92);',
      '  color: #fff !important;',
      '  font: 700 14px Arial, sans-serif !important;',
      '  cursor: pointer;',
      '  box-shadow: 0 0 10px rgba(0,229,255,.25);',
      '  transition: .2s ease;',
      '}',
      '#ft-favourites-modal button:hover {',
      '  background: linear-gradient(90deg,#00e5ff,#00ff99);',
      '  color: #000 !important;',
      '}',
      '@media (max-width: 640px) {',
      '  #ft-game-favourites { top: 8px; right: 108px; }',
      '  #ft-favourites-button { min-width: 40px; height: 40px; padding: 0 10px; font-size: 16px !important; }',
      '  #ft-favourites-dropdown {',
      '    position: fixed;',
      '    top: 52px;',
      '    left: 12px;',
      '    right: 12px;',
      '    width: auto;',
      '  }',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function getRoot() {
    return document.getElementById(ROOT_ID);
  }

  function findHomeControl() {
    return document.getElementById('homeButton')
      || document.querySelector('a[href="https://ftgames.xyz/games"]')
      || document.querySelector('a[href="/games"]')
      || document.querySelector('a[href="/games.html"]');
  }

  function positionRoot() {
    var root = getRoot();
    if (!root) return;
    var home = findHomeControl();
    var gap = 8;
    if (home) {
      var rect = home.getBoundingClientRect();
      root.style.top = Math.max(8, rect.top) + 'px';
      root.style.right = Math.max(10, window.innerWidth - rect.left + gap) + 'px';
    } else {
      root.style.top = '10px';
      root.style.right = '10px';
    }
  }

  function closeDropdown() {
    var dropdown = document.getElementById('ft-favourites-dropdown');
    var button = document.getElementById('ft-favourites-button');
    var overlay = document.getElementById('ft-favourites-overlay');
    dropdownOpen = false;
    if (dropdown) dropdown.hidden = true;
    if (button) button.setAttribute('aria-expanded', 'false');
    if (overlay && !modalOpen) overlay.hidden = true;
  }

  function closeModal() {
    var modal = document.getElementById('ft-favourites-modal');
    var overlay = document.getElementById('ft-favourites-overlay');
    modalOpen = false;
    pendingHref = null;
    if (modal) modal.hidden = true;
    if (overlay && !dropdownOpen) overlay.hidden = true;
  }

  function openDropdown() {
    renderDropdown();
    var dropdown = document.getElementById('ft-favourites-dropdown');
    var button = document.getElementById('ft-favourites-button');
    var overlay = document.getElementById('ft-favourites-overlay');
    dropdownOpen = true;
    if (dropdown) dropdown.hidden = false;
    if (button) button.setAttribute('aria-expanded', 'true');
    if (overlay) overlay.hidden = false;
  }

  function toggleDropdown() {
    if (modalOpen) return;
    if (dropdownOpen) closeDropdown();
    else openDropdown();
  }

  function openModal(href) {
    pendingHref = href;
    closeDropdown();
    var modal = document.getElementById('ft-favourites-modal');
    var overlay = document.getElementById('ft-favourites-overlay');
    modalOpen = true;
    if (modal) {
      modal.hidden = false;
      var stay = document.getElementById('ft-favourites-stay');
      if (stay) stay.focus();
    }
    if (overlay) overlay.hidden = true;
  }

  function confirmSwitch() {
    if (!pendingHref) {
      closeModal();
      return;
    }
    window.location.href = pendingHref;
  }

  function renderDropdown() {
    var list = document.getElementById('ft-favourites-list');
    var empty = document.getElementById('ft-favourites-empty');
    if (!list || !empty) return;

    var favorites = getFavorites();
    var catalog = getCatalog();
    list.innerHTML = '';

    if (favorites.length === 0) {
      empty.hidden = false;
      list.hidden = true;
      return;
    }

    empty.hidden = true;
    list.hidden = false;

    favorites.forEach(function (id) {
      var entry = catalog[id] || {};
      var title = entry.title || fallbackTitle(id);
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'ft-favourite-item';
      item.setAttribute('data-href', id);
      if (isCurrentGame(id)) {
        item.classList.add('is-current');
        item.setAttribute('aria-current', 'page');
      }

      var thumbnail = resolveThumbnail(entry.thumbnail);
      if (thumbnail) {
        var thumb = document.createElement('img');
        thumb.className = 'ft-favourite-thumb';
        thumb.src = thumbnail;
        thumb.alt = '';
        thumb.addEventListener('error', function () {
          var fallback = document.createElement('span');
          fallback.className = 'ft-favourite-fallback';
          fallback.setAttribute('aria-hidden', 'true');
          fallback.textContent = '★';
          thumb.replaceWith(fallback);
        });
        item.appendChild(thumb);
      } else {
        var fallback = document.createElement('span');
        fallback.className = 'ft-favourite-fallback';
        fallback.setAttribute('aria-hidden', 'true');
        fallback.textContent = '★';
        item.appendChild(fallback);
      }

      var name = document.createElement('span');
      name.className = 'ft-favourite-name';
      name.textContent = title;
      item.appendChild(name);

      item.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        if (isCurrentGame(id)) {
          closeDropdown();
          return;
        }
        openModal(id);
      });

      list.appendChild(item);
    });
  }

  function buildUi() {
    if (getRoot()) return;

    injectStyles();

    var overlay = document.createElement('div');
    overlay.id = 'ft-favourites-overlay';
    overlay.hidden = true;
    overlay.addEventListener('click', function () {
      if (dropdownOpen) closeDropdown();
    });

    var root = document.createElement('div');
    root.id = ROOT_ID;

    var button = document.createElement('button');
    button.id = 'ft-favourites-button';
    button.type = 'button';
    button.setAttribute('aria-label', 'Saved favourites');
    button.setAttribute('aria-haspopup', 'true');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'ft-favourites-dropdown');
    button.title = 'Saved favourites';
    button.textContent = '⭐️';
    button.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      toggleDropdown();
    });

    var dropdown = document.createElement('div');
    dropdown.id = 'ft-favourites-dropdown';
    dropdown.hidden = true;
    dropdown.setAttribute('role', 'menu');
    dropdown.setAttribute('aria-label', 'Saved favourites');

    var heading = document.createElement('h2');
    heading.textContent = 'Saved favourites';

    var empty = document.createElement('p');
    empty.id = 'ft-favourites-empty';
    empty.className = 'ft-favourites-empty';
    empty.textContent = 'No saved favourites yet. Favourite a game on the Games page to see it here.';

    var list = document.createElement('div');
    list.id = 'ft-favourites-list';
    list.className = 'ft-favourites-list';

    dropdown.appendChild(heading);
    dropdown.appendChild(empty);
    dropdown.appendChild(list);
    root.appendChild(button);
    root.appendChild(dropdown);

    var modal = document.createElement('div');
    modal.id = 'ft-favourites-modal';
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'ft-favourites-modal-title');
    modal.innerHTML = [
      '<div class="ft-favourites-dialog">',
      '  <h2 id="ft-favourites-modal-title">Are you sure?</h2>',
      '  <p>If you switch games, you might lose your progress on this one!</p>',
      '  <div class="ft-favourites-actions">',
      '    <button type="button" id="ft-favourites-switch">Yes, switch</button>',
      '    <button type="button" id="ft-favourites-stay">No, stay</button>',
      '  </div>',
      '</div>'
    ].join('');

    modal.addEventListener('click', function (event) {
      if (event.target === modal) closeModal();
    });

    document.body.appendChild(overlay);
    document.body.appendChild(root);
    document.body.appendChild(modal);
    positionRoot();
    window.requestAnimationFrame(positionRoot);

    document.getElementById('ft-favourites-switch').addEventListener('click', confirmSwitch);
    document.getElementById('ft-favourites-stay').addEventListener('click', closeModal);
  }

  function onKeyDown(event) {
    if (event.key !== 'Escape') return;
    if (modalOpen) {
      event.preventDefault();
      closeModal();
      return;
    }
    if (dropdownOpen) {
      event.preventDefault();
      closeDropdown();
    }
  }

  function onDocumentClick(event) {
    if (!dropdownOpen || modalOpen) return;
    var root = getRoot();
    if (root && root.contains(event.target)) return;
    closeDropdown();
  }

  function init() {
    if (!document.body) return;
    buildUi();
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onDocumentClick);
    window.addEventListener('resize', positionRoot);
    window.addEventListener('load', positionRoot);
    window.addEventListener('storage', function (event) {
      if (event.key === STORAGE_KEY || event.key === CATALOG_KEY) {
        if (dropdownOpen) renderDropdown();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
