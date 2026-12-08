/**
 * ============================================================================
 * AIAC Research Centre - Admin Portal Layout & Navigation Controller
 * Phase 2 Member 2 Module: Sidebar, Topbar, Dropdowns & Responsive Controls
 * ============================================================================
 * 
 * PURPOSE:
 * Manages all interactive layout components for the Admin Portal:
 * - Desktop sidebar collapse/expand with localStorage persistence
 * - Mobile sidebar drawer open/close with backdrop dismissal
 * - Active page navigation indicator
 * - Admin user profile dropdown menu (with outside click & ESC handling)
 * - Notification trigger interactions
 * - Integration with AIAC Dark/Light theme manager (theme.js)
 * ============================================================================
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    initDesktopSidebar();
    initMobileSidebar();
    initActiveNavLinks();
    initProfileDropdown();
    initNotifications();
  });

  /**
   * 1. Desktop Sidebar Collapse and Expand
   * Saves user preference in localStorage to remember collapsed state across page visits.
   */
  function initDesktopSidebar() {
    var sidebar = document.getElementById('admin-sidebar');
    var toggleBtn = document.getElementById('sidebar-toggle-btn');
    var storageKey = 'aiac_admin_sidebar_collapsed';

    if (!sidebar || !toggleBtn) return;

    // Check saved collapse state on load (desktop only)
    if (window.innerWidth > 768) {
      var isCollapsed = localStorage.getItem(storageKey) === 'true';
      if (isCollapsed) {
        sidebar.classList.add('collapsed');
        toggleBtn.setAttribute('aria-expanded', 'false');
      } else {
        toggleBtn.setAttribute('aria-expanded', 'true');
      }
    }

    // Toggle on button click
    toggleBtn.addEventListener('click', function (e) {
      e.preventDefault();
      var nowCollapsed = sidebar.classList.toggle('collapsed');
      toggleBtn.setAttribute('aria-expanded', nowCollapsed ? 'false' : 'true');
      localStorage.setItem(storageKey, nowCollapsed ? 'true' : 'false');
    });
  }

  /**
   * 2. Mobile Sidebar Open, Close & Backdrop Dismissal
   */
  function initMobileSidebar() {
    var sidebar = document.getElementById('admin-sidebar');
    var mobileToggleBtn = document.getElementById('mobile-sidebar-toggle-btn');
    var backdrop = document.getElementById('admin-sidebar-backdrop');
    var mobileCloseBtn = document.getElementById('mobile-sidebar-close-btn');

    if (!sidebar) return;

    function openMobileSidebar() {
      sidebar.classList.add('mobile-open');
      if (backdrop) {
        backdrop.classList.add('open');
      }
      document.body.style.overflow = 'hidden';
    }

    function closeMobileSidebar() {
      sidebar.classList.remove('mobile-open');
      if (backdrop) {
        backdrop.classList.remove('open');
      }
      document.body.style.overflow = '';
    }

    if (mobileToggleBtn) {
      mobileToggleBtn.addEventListener('click', function (e) {
        e.preventDefault();
        openMobileSidebar();
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', function () {
        closeMobileSidebar();
      });
    }

    if (mobileCloseBtn) {
      mobileCloseBtn.addEventListener('click', function (e) {
        e.preventDefault();
        closeMobileSidebar();
      });
    }

    // Close on Escape key
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sidebar.classList.contains('mobile-open')) {
        closeMobileSidebar();
      }
    });

    // Close on mobile link navigation
    var navLinks = sidebar.querySelectorAll('.admin-nav-item');
    navLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        if (window.innerWidth <= 768) {
          closeMobileSidebar();
        }
      });
    });
  }

  /**
   * 3. Active Navigation Highlighting
   * Highlights the current route based on window.location.pathname.
   */
  function initActiveNavLinks() {
    var currentPath = window.location.pathname.split('/').pop() || 'index.html';
    var navLinks = document.querySelectorAll('.admin-nav-item');

    navLinks.forEach(function (link) {
      var href = link.getAttribute('href');
      if (!href) return;

      var linkPath = href.split('#')[0].split('?')[0];

      if (
        linkPath === currentPath ||
        (currentPath === '' && linkPath === 'index.html') ||
        (currentPath === 'index.html' && linkPath === '')
      ) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      } else {
        link.classList.remove('active');
        link.removeAttribute('aria-current');
      }
    });
  }

  /**
   * 4. Admin Profile Dropdown Menu
   */
  function initProfileDropdown() {
    var profileBtn = document.getElementById('admin-profile-btn');
    var dropdownMenu = document.getElementById('admin-profile-dropdown');

    if (!profileBtn || !dropdownMenu) return;

    function toggleDropdown(forceState) {
      var isOpen = forceState !== undefined ? forceState : !dropdownMenu.classList.contains('open');
      if (isOpen) {
        dropdownMenu.classList.add('open');
        profileBtn.setAttribute('aria-expanded', 'true');
      } else {
        dropdownMenu.classList.remove('open');
        profileBtn.setAttribute('aria-expanded', 'false');
      }
    }

    profileBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleDropdown();
    });

    // Close when clicking outside
    document.addEventListener('click', function (e) {
      if (!profileBtn.contains(e.target) && !dropdownMenu.contains(e.target)) {
        toggleDropdown(false);
      }
    });

    // Close on Escape key
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dropdownMenu.classList.contains('open')) {
        toggleDropdown(false);
        profileBtn.focus();
      }
    });
  }

  /**
   * 5. Basic Notification Interaction (Demonstration Feedback)
   */
  function initNotifications() {
    var notifBtn = document.getElementById('notification-btn');
    if (!notifBtn) return;

    notifBtn.addEventListener('click', function (e) {
      e.preventDefault();
      showAdminToast('3 demonstration activity logs recorded in Phase 1 store.', '🔔');
    });
  }

  /**
   * Lightweight Toast Notification Helper
   * Independent of external libraries; uses admin.css styling.
   */
  function showAdminToast(message, icon) {
    var toastIcon = icon || '✓';
    var container = document.getElementById('admin-toast-container');

    if (!container) {
      container = document.createElement('div');
      container.id = 'admin-toast-container';
      container.className = 'fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none';
      document.body.appendChild(container);
    }

    var toast = document.createElement('div');
    toast.className = 'admin-card flex items-center gap-3 py-3 px-4 shadow-xl border border-[var(--admin-border-strong)] bg-[var(--admin-bg-surface)] text-[var(--admin-text-main)] text-xs font-sans pointer-events-auto transition-all duration-300';
    toast.style.minWidth = '260px';
    toast.style.transform = 'translateY(10px)';
    toast.style.opacity = '0';

    toast.innerHTML = '<span class="text-blue-500 font-bold text-sm">' + toastIcon + '</span><span class="font-medium">' + message + '</span>';
    container.appendChild(toast);

    // Trigger animation in
    requestAnimationFrame(function () {
      toast.style.transform = 'translateY(0)';
      toast.style.opacity = '1';
    });

    // Auto dismiss after 3 seconds
    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(function () {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, 3200);
  }

  // Expose toast helper for future admin pages
  window.showAdminToast = showAdminToast;
})();

