/* ==========================================================================
   DeskGrid — macOS Workspace Router, Chrome Controller & Hotkeys
   Routes: #/overview, #/records, #/groups, #/group/<id>, #/apis, #/analytics, #/settings
   Shortcuts: Cmd/Ctrl+K (Spotlight), [ (Toggle Sidebar), Esc (Close Sheet)
   ========================================================================== */

(function (global) {
  'use strict';

  var currentRoute = 'overview';

  /** 解析 Hash 路由字符串，统一映射到视图键名（如 overview / doc:<id> / group:<id>） */
  function parseRoute(rawHash) {
    var clean = String(rawHash || '').replace(/^#\/?/, '').trim();
    if (!clean || clean === 'overview') return 'overview';
    if (clean === 'compare' || clean === 'records' || clean === 'docs' || clean === 'groups' || clean === 'apis' || clean === 'analytics' || clean === 'settings') {
      return clean;
    }
    if (clean.indexOf('docs/') === 0 && clean.length > 5) {
      return 'doc:' + decodeURIComponent(clean.slice(5));
    }
    if (clean.indexOf('group/') === 0 && clean.length > 6) {
      return 'group:' + decodeURIComponent(clean.slice(6));
    }
    return 'overview';
  }

  function closeMobileNav() {
    var shell = document.getElementById('mac-shell');
    if (shell) shell.classList.remove('is-mobile-open');
  }

  /** 绑定侧边栏、红黄绿圆点与顶部工具栏的所有交互事件 */
  function bindChrome() {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var shell = document.getElementById('mac-shell');
    var sidebar = document.getElementById('sidebar-host');
    var toolbar = document.getElementById('toolbar-host');
    var scrim = document.getElementById('sidebar-scrim');

    if (shell) {
      shell.classList.toggle('is-collapsed', !!Store.getState().settings.sidebarCollapsed);
    }
    if (scrim) scrim.onclick = closeMobileNav;

    if (sidebar) {
      var homeDot = sidebar.querySelector('[data-win-home]');
      if (homeDot) homeDot.addEventListener('click', function () { navigate('overview'); });

      var densityDot = sidebar.querySelector('[data-win-density]');
      if (densityDot) {
        densityDot.addEventListener('click', function () {
          var next = Store.toggleDensity();
          UI.toast(next.density === 'compact' ? '已切换为紧凑行高' : '已切换为舒适行高');
        });
      }

      var fsDot = sidebar.querySelector('[data-win-fullscreen]');
      if (fsDot) {
        fsDot.addEventListener('click', function () {
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(function () {});
          } else if (document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(function () {
              UI.toast('当前窗口环境不支持全屏切换');
            });
          }
        });
      }

      var toggleBtn = sidebar.querySelector('[data-toggle-sidebar]');
      if (toggleBtn) {
        toggleBtn.addEventListener('click', function () {
          Store.toggleSidebar();
          if (shell) shell.classList.toggle('is-collapsed', !!Store.getState().settings.sidebarCollapsed);
        });
      }

      var searchBtn = sidebar.querySelector('[data-open-spotlight]');
      if (searchBtn) {
        searchBtn.addEventListener('click', function () {
          closeMobileNav();
          UI.openSpotlight();
        });
      }

      var toggleOtherBtn = sidebar.querySelector('[data-toggle-other]');
      if (toggleOtherBtn) {
        toggleOtherBtn.addEventListener('click', function () {
          var section = sidebar.querySelector('[data-other-section]');
          var body = sidebar.querySelector('#sidebar-other-body');
          var currentlyOpen = section ? section.classList.contains('is-open') : false;
          var nextOpen = !currentlyOpen;
          Store.toggleOtherGroup(nextOpen);
          if (section) {
            section.classList.toggle('is-open', nextOpen);
            section.classList.toggle('is-folded', !nextOpen);
          }
          if (body) body.hidden = !nextOpen;
          toggleOtherBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
          var meta = toggleOtherBtn.querySelector('.sidebar-group__meta');
          if (nextOpen && meta) {
            meta.remove();
          } else if (!nextOpen && !meta) {
            var badge = document.createElement('span');
            badge.className = 'sidebar-group__meta';
            badge.textContent = '4';
            toggleOtherBtn.appendChild(badge);
          }
        });
      }

      var quickGrp = sidebar.querySelector('[data-quick-add-group]');
      if (quickGrp) {
        quickGrp.addEventListener('click', function () {
          closeMobileNav();
          UI.openGroupModal(null, function (created) {
            navigate('group/' + encodeURIComponent(created.id));
          });
        });
      }

      var themeBtn = sidebar.querySelector('[data-toggle-theme]');
      if (themeBtn) {
        themeBtn.addEventListener('click', function () {
          Store.toggleTheme();
          renderApp();
        });
      }

      var settingsBtn = sidebar.querySelector('[data-open-settings]');
      if (settingsBtn) {
        settingsBtn.addEventListener('click', function () {
          closeMobileNav();
          navigate('settings');
        });
      }

      sidebar.querySelectorAll('[data-nav-link]').forEach(function (a) {
        a.addEventListener('click', closeMobileNav);
      });
    }

    if (toolbar) {
      var mobBtn = toolbar.querySelector('[data-open-mobile-nav]');
      if (mobBtn && shell) {
        mobBtn.addEventListener('click', function () {
          shell.classList.add('is-mobile-open');
        });
      }

      var undoBtn = toolbar.querySelector('[data-open-undo]');
      if (undoBtn) {
        undoBtn.addEventListener('click', function () {
          UI.openUndoDrawer();
        });
      }

      var addRecBtn = toolbar.querySelector('[data-toolbar-add-record]');
      if (addRecBtn) {
        addRecBtn.addEventListener('click', function () {
          UI.openRecordModal(addRecBtn.getAttribute('data-toolbar-add-record') || '');
        });
      }

      var addGrpBtn = toolbar.querySelector('[data-toolbar-add-group]');
      if (addGrpBtn) {
        addGrpBtn.addEventListener('click', function () {
          UI.openGroupModal();
        });
      }

      var addApiBtn = toolbar.querySelector('[data-toolbar-add-api]');
      if (addApiBtn) {
        addApiBtn.addEventListener('click', function () {
          if (global.DeskViews.openConnectorModal) global.DeskViews.openConnectorModal(null);
        });
      }

      var addDocBtn = toolbar.querySelector('[data-toolbar-add-doc]');
      if (addDocBtn) {
        addDocBtn.addEventListener('click', function () {
          if (global.DeskViews.createNewDoc) global.DeskViews.createNewDoc('md');
        });
      }

      var addCmpBtn = toolbar.querySelector('[data-toolbar-add-compare]');
      if (addCmpBtn) {
        addCmpBtn.addEventListener('click', function () {
          var maxCmps = Store.MAX_COMPARISONS || 10;
          if (Store.getComparisons().length >= maxCmps) {
            UI.toast('最多支持创建 ' + maxCmps + ' 个对比表格，请先删除一个', 'error');
            return;
          }
          var used = {};
          Store.getComparisons().forEach(function (c) { used[c.title] = true; });
          var nextTitle = '对比表 ' + (Store.getComparisons().length + 1);
          for (var i = 1; i <= maxCmps; i++) {
            if (!used['对比表 ' + i]) { nextTitle = '对比表 ' + i; break; }
          }
          var created = Store.addComparison({ title: nextTitle });
          if (!created) {
            UI.toast('最多支持创建 ' + maxCmps + ' 个对比表格，请先删除一个', 'error');
            return;
          }
          if (global.DeskViews.selectComparison) global.DeskViews.selectComparison(created.id);
          UI.toast('已创建「' + created.title + '」（' + Store.getComparisons().length + '/' + maxCmps + '）', 'success');
          navigate('compare');
        });
      }
    }
  }

  /** 根据当前路由重新渲染侧边栏、工具栏与主视图区域 */
  function renderApp() {
    var Store = global.DeskStore;
    var UI = global.DeskUI;
    var Views = global.DeskViews;

    Store.applyThemeAndDensity();
    currentRoute = parseRoute(global.location.hash);

    var sidebar = document.getElementById('sidebar-host');
    var toolbar = document.getElementById('toolbar-host');
    var main = document.getElementById('main-host');

    if (sidebar) sidebar.innerHTML = UI.renderSidebar(currentRoute);
    if (toolbar) toolbar.innerHTML = UI.renderToolbar(currentRoute);
    bindChrome();

    var label = UI.getRouteLabel(currentRoute);
    document.title = label + ' · ' + (Store.getState().settings.workspaceName || '个人数据工作台');

    if (!main) return;
    main.innerHTML = '';

    try {
      if (currentRoute.indexOf('group:') === 0) {
        Views.groupDetail(main, currentRoute.slice(6));
      } else if (currentRoute.indexOf('doc:') === 0) {
        Views.docs(main, currentRoute.slice(4));
      } else if (typeof Views[currentRoute] === 'function') {
        Views[currentRoute](main);
      } else {
        Views.overview(main);
      }
    } catch (err) {
      console.error('View render error:', err);
      main.innerHTML = UI.emptyState({
        title: '页面渲染异常',
        desc: String(err && err.message ? err.message : err)
      });
    }
  }

  function navigate(target) {
    var clean = String(target || 'overview').replace(/^#\/?/, '');
    if (global.DeskUI) global.DeskUI.closeModal();
    closeMobileNav();
    var nextHash = '#/' + clean;
    if (global.location.hash === nextHash) {
      renderApp();
    } else {
      global.location.hash = nextHash;
    }
  }

  function isTyping(el) {
    if (!el) return false;
    var tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  function boot() {
    global.addEventListener('hashchange', function () {
      if (global.DeskUI) global.DeskUI.closeModal();
      renderApp();
      global.scrollTo(0, 0);
    });

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        global.DeskUI.openSpotlight();
        return;
      }
      if (e.key === 'Escape') {
        global.DeskUI.closeModal();
        closeMobileNav();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !isTyping(e.target)) {
        var entries = global.DeskStore.getUndoEntries ? global.DeskStore.getUndoEntries() : [];
        if (entries.length) {
          e.preventDefault();
          var res = global.DeskStore.undoLatest();
          if (res.ok) {
            renderApp();
            global.DeskUI.toast('已撤回「' + res.label + '」', 'success');
          }
        }
        return;
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e.target) && e.key === '[') {
        e.preventDefault();
        global.DeskStore.toggleSidebar();
        var shell = document.getElementById('mac-shell');
        if (shell) shell.classList.toggle('is-collapsed', !!global.DeskStore.getState().settings.sidebarCollapsed);
      }
    });

    function syncUndoBadge() {
      var count = global.DeskStore.getUndoEntries ? global.DeskStore.getUndoEntries().length : 0;
      var btn = document.querySelector('[data-open-undo]');
      var badge = document.querySelector('[data-undo-badge]');
      if (btn) btn.classList.toggle('has-items', count > 0);
      if (badge) {
        badge.textContent = String(count);
        badge.hidden = count === 0;
      }
    }

    if (global.DeskStore.subscribeUndo) {
      global.DeskStore.subscribeUndo(syncUndoBadge);
    }
    var lastShownWarn = '';
    if (global.DeskStore.subscribeStorage) {
      global.DeskStore.subscribeStorage(function (stats) {
        if (stats && stats.lastWarning && stats.lastWarning !== lastShownWarn) {
          lastShownWarn = stats.lastWarning;
          global.DeskUI.toast(stats.lastWarning, 'error');
        } else if (stats && !stats.lastWarning) {
          lastShownWarn = '';
        }
      });
    }
    setInterval(function () {
      if (global.DeskStore.getUndoEntries) {
        global.DeskStore.getUndoEntries();
        syncUndoBadge();
      }
    }, 5000);

    // 后台定时自动刷新检查器：每 30 秒扫描一次已开启 refreshMinutes 的 API 接口
    var refreshBusy = {};
    setInterval(function () {
      var st = global.DeskStore.getState();
      var conns = st && Array.isArray(st.connectors) ? st.connectors : [];
      var now = Date.now();
      conns.forEach(function (c) {
        var mins = Number(c.refreshMinutes) || 0;
        if (mins <= 0 || refreshBusy[c.id]) return;
        var lastTs = c.lastSyncAt ? Date.parse(c.lastSyncAt) : 0;
        if (!lastTs || (now - lastTs) >= mins * 60 * 1000) {
          refreshBusy[c.id] = true;
          global.DeskStore.syncConnectorNow(c.id).then(function (res) {
            refreshBusy[c.id] = false;
            if (res && res.ok) {
              global.DeskUI.toast('自动同步「' + c.name + '」完成', 'success');
              if (currentRoute === 'overview' || currentRoute === 'records' || currentRoute === 'apis') {
                renderApp();
              }
            }
          }).catch(function () {
            refreshBusy[c.id] = false;
          });
        }
      });
    }, 30000);

    renderApp();
  }

  global.DeskApp = {
    navigate: navigate,
    rerender: renderApp,
    getRoute: function () { return currentRoute; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
