/**
 * ============================================================================
 * AIAC Research Centre - User Management Controller
 * Phase 4 Member 2 Module: Search, Filtering, Sorting, Pagination & Modals
 * ============================================================================
 *
 * PURPOSE:
 * Frontend-only User Management for the AIAC Admin Portal. Works on a deep
 * copy of the FICTIONAL demo users from AIAC_MOCK_DATA.getUsers().
 *
 * IMPORTANT - SECURITY NOTICE:
 * - Everything here is an in-memory DEMO. Nothing is persisted, sent to a
 *   server, or stored in localStorage / sessionStorage. Reloading the page
 *   restores the original mock data.
 * - Safeguards such as "cannot demote yourself" and "cannot remove the last
 *   active Admin" are USER-EXPERIENCE aids only. Client-side JavaScript can be
 *   bypassed by anyone, so they are NOT authorization. Real permission
 *   enforcement must be implemented by the shared backend.
 * ============================================================================
 */

(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // 1. Constants & In-Memory State
  // ---------------------------------------------------------------------------

  // Demo-only stand-in for "the signed-in admin". There is no real session.
  var DEMO_ACTING_ADMIN_ID = 'usr-002';

  var VALID_ROLES = ['Admin', 'Faculty', 'Pod Lead', 'Scholar', 'Student'];
  var STATUS_LABELS = {
    active: 'Active',
    pending: 'Pending',
    inactive: 'Inactive',
    suspended: 'Suspended'
  };
  var CATEGORY_LABELS = {
    student_applicant: 'Student Applicant',
    research_applicant: 'Research Applicant'
  };

  // Status action definitions: which resulting status each action produces.
  var STATUS_ACTIONS = {
    approve: { from: ['pending'], to: 'active', title: 'Approve Pending User', verb: 'approve', confirm: 'Approve' },
    deactivate: { from: ['active'], to: 'inactive', title: 'Deactivate Account', verb: 'deactivate', confirm: 'Deactivate' },
    suspend: { from: ['active'], to: 'suspended', title: 'Suspend Account', verb: 'suspend', confirm: 'Suspend' },
    activate: { from: ['inactive', 'suspended'], to: 'active', title: 'Activate Account', verb: 'activate', confirm: 'Activate' }
  };

  var usersState = [];
  var currentFilteredUsers = [];
  var pendingStatusAction = null; // { userId, action }
  var modalOpener = null; // { el, action, id } used to restore focus
  var demoIdCounter = 0;

  var settings = {
    searchQuery: '',
    roleFilter: 'all',
    statusFilter: 'all',
    sortBy: 'date-desc',
    currentPage: 1,
    pageSize: 8
  };

  document.addEventListener('DOMContentLoaded', function () {
    if (typeof window.AIAC_MOCK_DATA === 'undefined') {
      console.error('[AIAC User Management] AIAC_MOCK_DATA engine not found. Ensure admin-mock-data.js is loaded.');
      return;
    }

    usersState = window.AIAC_MOCK_DATA.getUsers();

    var actingEl = document.getElementById('demo-acting-admin');
    var acting = findUserById(DEMO_ACTING_ADMIN_ID);
    if (actingEl) {
      actingEl.textContent = acting ? acting.full_name + ' (' + acting.id + ')' : 'none';
    }

    initEventListeners();
    applyFiltersAndRender();
  });

  // ---------------------------------------------------------------------------
  // 2. Event Listeners
  // ---------------------------------------------------------------------------
  function initEventListeners() {
    var searchInput = document.getElementById('user-search-input');
    var roleFilter = document.getElementById('role-filter');
    var statusFilter = document.getElementById('status-filter');
    var sortSelect = document.getElementById('sort-select');

    if (searchInput) {
      searchInput.addEventListener('input', function (e) {
        settings.searchQuery = e.target.value.trim().toLowerCase();
        settings.currentPage = 1;
        applyFiltersAndRender();
      });
    }
    if (roleFilter) {
      roleFilter.addEventListener('change', function (e) {
        settings.roleFilter = e.target.value;
        settings.currentPage = 1;
        applyFiltersAndRender();
      });
    }
    if (statusFilter) {
      statusFilter.addEventListener('change', function (e) {
        settings.statusFilter = e.target.value;
        settings.currentPage = 1;
        applyFiltersAndRender();
      });
    }
    if (sortSelect) {
      sortSelect.addEventListener('change', function (e) {
        settings.sortBy = e.target.value;
        applyFiltersAndRender();
      });
    }

    function resetFilters() {
      settings.searchQuery = '';
      settings.roleFilter = 'all';
      settings.statusFilter = 'all';
      settings.sortBy = 'date-desc';
      settings.currentPage = 1;

      if (searchInput) searchInput.value = '';
      if (roleFilter) roleFilter.value = 'all';
      if (statusFilter) statusFilter.value = 'all';
      if (sortSelect) sortSelect.value = 'date-desc';

      applyFiltersAndRender();
    }

    var clearFiltersBtn = document.getElementById('clear-filters-btn');
    var emptyResetBtn = document.getElementById('empty-reset-btn');
    if (clearFiltersBtn) clearFiltersBtn.addEventListener('click', resetFilters);
    if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetFilters);

    // Row / card actions (event delegation; works for table and mobile cards)
    ['users-table-body', 'users-card-list'].forEach(function (id) {
      var container = document.getElementById(id);
      if (!container) return;
      container.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn || !container.contains(btn)) return;
        handleRowAction(btn);
      });
    });

    // Modal close buttons
    document.querySelectorAll('.close-modal-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var modalId = btn.getAttribute('data-modal');
        if (modalId) closeModal(modalId);
      });
    });

    // Backdrop click (only when the press AND release both happen on the backdrop)
    document.querySelectorAll('.admin-modal-backdrop').forEach(function (backdrop) {
      var pressedOnBackdrop = false;
      backdrop.addEventListener('mousedown', function (e) {
        pressedOnBackdrop = e.target === backdrop;
      });
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop && pressedOnBackdrop) closeModal(backdrop.id);
        pressedOnBackdrop = false;
      });
    });

    // Keyboard: Escape closes the open modal; Tab is kept inside it
    document.addEventListener('keydown', function (e) {
      var open = getOpenModals();
      if (!open.length) return;
      var top = open[open.length - 1];

      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal(top.id);
        return;
      }
      if (e.key === 'Tab') {
        trapFocus(e, top);
      }
    });

    var openAddUserBtn = document.getElementById('open-add-user-btn');
    if (openAddUserBtn) {
      openAddUserBtn.addEventListener('click', function () {
        resetAddUserForm();
        openModal('add-user-modal', { el: openAddUserBtn });
      });
    }

    var addUserForm = document.getElementById('add-user-form');
    if (addUserForm) addUserForm.addEventListener('submit', handleAddUser);

    var editUserForm = document.getElementById('edit-user-form');
    if (editUserForm) editUserForm.addEventListener('submit', handleEditUser);

    var changeRoleForm = document.getElementById('change-role-form');
    if (changeRoleForm) {
      changeRoleForm.addEventListener('submit', handleChangeRole);
      changeRoleForm.querySelectorAll('input[name="assigned_role"]').forEach(function (radio) {
        radio.addEventListener('change', function () {
          renderRolePermissionsPreview(radio.value);
          updateRoleBlockState();
        });
      });
    }

    var confirmStatusBtn = document.getElementById('confirm-status-btn');
    if (confirmStatusBtn) confirmStatusBtn.addEventListener('click', handleConfirmStatus);
  }

  function handleRowAction(btn) {
    var action = btn.getAttribute('data-action');
    var id = btn.getAttribute('data-id');
    var opener = { el: btn, action: action, id: id };

    if (action === 'view') openViewModal(id, opener);
    else if (action === 'edit') openEditModal(id, opener);
    else if (action === 'role') openChangeRoleModal(id, opener);
    else if (STATUS_ACTIONS[action]) openStatusConfirmModal(id, action, opener);
  }

  // ---------------------------------------------------------------------------
  // 3. Summary Statistics (each status counted separately)
  // ---------------------------------------------------------------------------
  function updateSummaryCards() {
    var counts = { active: 0, pending: 0, inactive: 0, suspended: 0 };
    usersState.forEach(function (user) {
      if (counts.hasOwnProperty(user.status)) counts[user.status]++;
    });

    setText('stat-total-users', usersState.length);
    setText('stat-active-users', counts.active);
    setText('stat-pending-users', counts.pending);
    setText('stat-inactive-users', counts.inactive);
    setText('stat-suspended-users', counts.suspended);
  }

  // ---------------------------------------------------------------------------
  // 4. Filters, Search & Sort
  // ---------------------------------------------------------------------------
  function applyFiltersAndRender() {
    updateSummaryCards();

    var q = settings.searchQuery;
    var filtered = usersState.filter(function (user) {
      if (settings.roleFilter !== 'all' && user.role !== settings.roleFilter) return false;
      if (settings.statusFilter !== 'all' && user.status !== settings.statusFilter) return false;
      if (!q) return true;
      return (
        containsText(user.full_name, q) ||
        containsText(user.email, q) ||
        containsText(user.usn_or_employee_id, q) ||
        containsText(user.id, q)
      );
    });

    filtered.sort(function (a, b) {
      if (settings.sortBy === 'name-asc') return (a.full_name || '').localeCompare(b.full_name || '');
      if (settings.sortBy === 'name-desc') return (b.full_name || '').localeCompare(a.full_name || '');
      if (settings.sortBy === 'date-asc') return new Date(a.created_at) - new Date(b.created_at);
      return new Date(b.created_at) - new Date(a.created_at);
    });

    currentFilteredUsers = filtered;

    var totalPages = Math.ceil(currentFilteredUsers.length / settings.pageSize) || 1;
    if (settings.currentPage > totalPages) settings.currentPage = totalPages;

    renderUsers();
    renderPagination();
  }

  function containsText(value, query) {
    return !!value && String(value).toLowerCase().indexOf(query) !== -1;
  }

  // ---------------------------------------------------------------------------
  // 5. Renderers (table for md+, cards for mobile). All values are escaped.
  // ---------------------------------------------------------------------------
  function renderUsers() {
    var tableBody = document.getElementById('users-table-body');
    var cardList = document.getElementById('users-card-list');
    var emptyState = document.getElementById('table-empty-state');

    if (!currentFilteredUsers.length) {
      if (tableBody) tableBody.innerHTML = '';
      if (cardList) cardList.innerHTML = '';
      if (emptyState) emptyState.classList.remove('hidden');
      return;
    }
    if (emptyState) emptyState.classList.add('hidden');

    var start = (settings.currentPage - 1) * settings.pageSize;
    var pageUsers = currentFilteredUsers.slice(start, start + settings.pageSize);

    if (tableBody) tableBody.innerHTML = pageUsers.map(renderTableRow).join('');
    if (cardList) cardList.innerHTML = pageUsers.map(renderUserCard).join('');
  }

  function renderTableRow(user) {
    return (
      '<tr data-user-id="' + escapeHtml(user.id) + '">' +
        '<td class="hidden lg:table-cell font-mono text-[11px] text-[#64748b] dark:text-[#94a3b8] font-medium">' +
          escapeHtml(user.id) +
        '</td>' +
        '<td>' +
          '<div class="flex items-center gap-3">' +
            avatarHtml(user.full_name, 'w-8 h-8') +
            '<div class="min-w-0">' +
              '<div class="font-medium text-xs text-[#091124] dark:text-white truncate max-w-[220px]">' + escapeHtml(user.full_name) + '</div>' +
              '<div class="text-[11px] font-mono text-[#64748b] dark:text-[#94a3b8] truncate max-w-[220px]">' + escapeHtml(user.email) + '</div>' +
            '</div>' +
          '</div>' +
        '</td>' +
        '<td>' + getRoleBadgeHtml(user.role) + '</td>' +
        '<td class="text-xs text-[#64748b] dark:text-[#94a3b8]">' + deptPodHtml(user) + '</td>' +
        '<td>' + getStatusBadgeHtml(user.status) + '</td>' +
        '<td class="hidden lg:table-cell text-xs font-mono text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">' + escapeHtml(formatDate(user.created_at)) + '</td>' +
        '<td class="text-right"><div class="inline-flex items-center gap-1 flex-wrap justify-end">' + renderActionButtons(user) + '</div></td>' +
      '</tr>'
    );
  }

  function renderUserCard(user) {
    return (
      '<li class="p-4 space-y-3" data-user-id="' + escapeHtml(user.id) + '">' +
        '<div class="flex items-start justify-between gap-3">' +
          '<div class="flex items-center gap-3 min-w-0">' +
            avatarHtml(user.full_name, 'w-9 h-9') +
            '<div class="min-w-0">' +
              '<div class="font-medium text-sm text-[#091124] dark:text-white truncate">' + escapeHtml(user.full_name) + '</div>' +
              '<div class="text-[11px] font-mono text-[#64748b] dark:text-[#94a3b8] truncate">' + escapeHtml(user.email) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="flex-shrink-0">' + getStatusBadgeHtml(user.status) + '</div>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-2">' +
          getRoleBadgeHtml(user.role) +
          '<span class="font-mono text-[10px] text-[#64748b] dark:text-[#94a3b8]">' + escapeHtml(user.id) + '</span>' +
        '</div>' +
        '<div class="text-xs text-[#64748b] dark:text-[#94a3b8]">' + deptPodHtml(user) + '</div>' +
        '<div class="flex flex-wrap items-center gap-1.5">' + renderActionButtons(user) + '</div>' +
      '</li>'
    );
  }

  function avatarHtml(name, sizeClasses) {
    return (
      '<div class="' + sizeClasses + ' rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-mono text-xs font-bold flex items-center justify-center flex-shrink-0 border border-blue-200 dark:border-blue-900/60" aria-hidden="true">' +
        escapeHtml(getInitials(name)) +
      '</div>'
    );
  }

  function deptPodHtml(user) {
    return (
      '<div class="truncate max-w-[200px]" title="' + escapeHtml(user.department || '') + '">' + escapeHtml(user.department || 'Department not set') + '</div>' +
      '<div class="truncate max-w-[200px] text-[11px] font-mono" title="' + escapeHtml(user.pod || '') + '">' + escapeHtml(user.pod || 'All Pods / Cross-Lab') + '</div>'
    );
  }

  var ICONS = {
    view: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>',
    edit: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>',
    role: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>',
    approve: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>',
    activate: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>',
    deactivate: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z"/>',
    suspend: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"/>'
  };

  var ACTION_COLORS = {
    approve: 'text-emerald-600',
    activate: 'text-emerald-600',
    deactivate: 'text-slate-500',
    suspend: 'text-red-500',
    role: 'text-purple-600 dark:text-purple-400'
  };

  function actionButtonHtml(action, user, label) {
    var name = user.full_name || 'user';
    var aria = label + ' - ' + name;
    return (
      '<button type="button" class="admin-btn-icon ' + (ACTION_COLORS[action] || '') + '" data-action="' + action + '" data-id="' + escapeHtml(user.id) + '" ' +
        'title="' + escapeHtml(label) + '" aria-label="' + escapeHtml(aria) + '">' +
        '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[action] + '</svg>' +
      '</button>'
    );
  }

  /**
   * Which actions are offered depends on status. Pending users can only be
   * viewed, edited or approved (no role change, no suspend/deactivate).
   */
  function renderActionButtons(user) {
    var html = actionButtonHtml('view', user, 'View details') + actionButtonHtml('edit', user, 'Edit profile');

    if (user.status !== 'pending') {
      html += actionButtonHtml('role', user, 'Change role');
    }
    if (user.status === 'pending') {
      html += actionButtonHtml('approve', user, 'Approve account');
    } else if (user.status === 'active') {
      html += actionButtonHtml('deactivate', user, 'Deactivate account');
      html += actionButtonHtml('suspend', user, 'Suspend account');
    } else if (user.status === 'inactive') {
      html += actionButtonHtml('activate', user, 'Activate account');
    } else if (user.status === 'suspended') {
      html += actionButtonHtml('activate', user, 'Reinstate account');
    }
    return html;
  }

  // ---------------------------------------------------------------------------
  // 6. Pagination
  // ---------------------------------------------------------------------------
  function renderPagination() {
    var info = document.getElementById('pagination-info');
    var controls = document.getElementById('pagination-controls');
    if (!info || !controls) return;

    var total = currentFilteredUsers.length;
    var totalPages = Math.ceil(total / settings.pageSize) || 1;

    if (total === 0) {
      info.textContent = '0 records found';
      controls.innerHTML = '';
      return;
    }

    var start = (settings.currentPage - 1) * settings.pageSize + 1;
    var end = Math.min(settings.currentPage * settings.pageSize, total);
    info.textContent = 'Showing ' + start + ' to ' + end + ' of ' + total + ' users';

    var html = '<button type="button" class="admin-pagination-btn" id="page-prev-btn" ' + (settings.currentPage === 1 ? 'disabled' : '') + ' aria-label="Previous page">‹</button>';

    for (var i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= settings.currentPage - 1 && i <= settings.currentPage + 1)) {
        html += '<button type="button" class="admin-pagination-btn page-num-btn ' + (i === settings.currentPage ? 'active' : '') + '" data-page="' + i + '" aria-label="Page ' + i + '"' + (i === settings.currentPage ? ' aria-current="page"' : '') + '>' + i + '</button>';
      } else if (i === settings.currentPage - 2 || i === settings.currentPage + 2) {
        html += '<span class="px-1 text-xs text-[#64748b]" aria-hidden="true">…</span>';
      }
    }

    html += '<button type="button" class="admin-pagination-btn" id="page-next-btn" ' + (settings.currentPage === totalPages ? 'disabled' : '') + ' aria-label="Next page">›</button>';
    controls.innerHTML = html;

    function goTo(page) {
      settings.currentPage = page;
      renderUsers();
      renderPagination();
    }

    var prevBtn = document.getElementById('page-prev-btn');
    var nextBtn = document.getElementById('page-next-btn');
    if (prevBtn) prevBtn.addEventListener('click', function () { if (settings.currentPage > 1) goTo(settings.currentPage - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { if (settings.currentPage < totalPages) goTo(settings.currentPage + 1); });

    controls.querySelectorAll('.page-num-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var page = parseInt(btn.getAttribute('data-page'), 10);
        if (page && page !== settings.currentPage) goTo(page);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 7. Demo-only UX safeguards (NOT security - see file header)
  // ---------------------------------------------------------------------------
  function countActiveAdmins() {
    return usersState.filter(function (u) { return u.role === 'Admin' && u.status === 'active'; }).length;
  }

  function isLastActiveAdmin(user) {
    return user.role === 'Admin' && user.status === 'active' && countActiveAdmins() <= 1;
  }

  /** Returns a human-readable reason if the status action should be blocked, else ''. */
  function getStatusBlockReason(user, action) {
    var def = STATUS_ACTIONS[action];
    if (!def || def.from.indexOf(user.status) === -1) {
      return 'This action is not available for an account with status "' + (STATUS_LABELS[user.status] || user.status) + '".';
    }
    if (action === 'deactivate' || action === 'suspend') {
      if (user.id === DEMO_ACTING_ADMIN_ID) {
        return 'Blocked: you cannot ' + def.verb + ' your own account. Ask another administrator to do this.';
      }
      if (isLastActiveAdmin(user)) {
        return 'Blocked: this is the last remaining active Admin. At least one active Admin account must stay available.';
      }
    }
    return '';
  }

  /** Returns a human-readable reason if the role change should be blocked, else ''. */
  function getRoleBlockReason(user, newRole) {
    if (user.status === 'pending') {
      return 'Blocked: pending users must be approved before their role can be changed.';
    }
    if (VALID_ROLES.indexOf(newRole) === -1) {
      return 'Blocked: "' + newRole + '" is not a supported role.';
    }
    if (user.role === 'Admin' && newRole !== 'Admin') {
      if (user.id === DEMO_ACTING_ADMIN_ID) {
        return 'Blocked: you cannot demote your own Admin account. Ask another administrator to change your role.';
      }
      if (isLastActiveAdmin(user)) {
        return 'Blocked: this is the last remaining active Admin and cannot be demoted. At least one active Admin account must stay available.';
      }
    }
    return '';
  }

  // ---------------------------------------------------------------------------
  // 8. Modals (focus handling, scroll lock, Escape / backdrop)
  // ---------------------------------------------------------------------------
  function getOpenModals() {
    return Array.prototype.slice.call(document.querySelectorAll('.admin-modal-backdrop.open'));
  }

  function openModal(modalId, opener) {
    var modal = document.getElementById(modalId);
    if (!modal) return;

    modalOpener = opener || { el: document.activeElement };
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    var target =
      modal.querySelector('input[type="radio"]:checked') ||
      modal.querySelector('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])') ||
      modal.querySelector('.admin-modal-footer button:not([disabled])') ||
      modal.querySelector('button:not([disabled])');
    if (target) target.focus();
  }

  function closeModal(modalId) {
    var modal = document.getElementById(modalId);
    if (!modal) return;

    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    // Always release the scroll lock once no modal remains open
    if (!getOpenModals().length) document.body.style.overflow = '';

    if (modalId === 'status-confirm-modal') pendingStatusAction = null;
    restoreFocus();
  }

  function restoreFocus() {
    var opener = modalOpener;
    modalOpener = null;
    var target = null;

    if (opener && opener.action && opener.id) {
      var matches = document.querySelectorAll('[data-action="' + opener.action + '"][data-id="' + cssEscape(opener.id) + '"]');
      for (var i = 0; i < matches.length; i++) {
        if (matches[i].offsetParent !== null) { target = matches[i]; break; }
      }
    }
    if (!target && opener && opener.el && opener.el.isConnected && opener.el.offsetParent !== null) {
      target = opener.el;
    }
    if (!target) target = document.getElementById('user-search-input');
    if (target && typeof target.focus === 'function') target.focus();
  }

  function trapFocus(e, modal) {
    var focusables = Array.prototype.slice.call(
      modal.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])')
    ).filter(function (el) { return el.offsetParent !== null; });
    if (!focusables.length) return;

    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    } else if (!modal.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  }

  // A. View User Details
  function openViewModal(userId, opener) {
    var user = findUserById(userId);
    if (!user) return;

    setText('view-user-avatar', getInitials(user.full_name));
    setText('view-user-name', user.full_name);
    setText('view-user-email', user.email);
    setText('view-user-id', 'Account ID: ' + user.id);
    setText('view-user-usn', user.usn_or_employee_id || 'Not provided');
    setText('view-user-date', formatDateTime(user.created_at));
    setText('view-user-dept', user.department || 'Not set');
    setText('view-user-pod', user.pod || 'All Pods / Cross-Lab');

    setHtml('view-user-role-badge', getRoleBadgeHtml(user.role));
    setHtml('view-user-status-badge', getStatusBadgeHtml(user.status));

    // Registration information (fictional demo data)
    setText('view-user-category', CATEGORY_LABELS[user.account_category] || 'Not recorded (added by admin in demo)');
    setText('view-user-interests', user.research_interests || 'None provided');
    if (user.terms_accepted === true) {
      setText('view-user-terms', 'Accepted' + (user.terms_accepted_at ? ' on ' + formatDate(user.terms_accepted_at) : ''));
    } else {
      setText('view-user-terms', 'Not recorded');
    }

    // Role information
    var defs = window.AIAC_MOCK_DATA.getRoleDefinitions ? window.AIAC_MOCK_DATA.getRoleDefinitions() : {};
    setText('view-user-role-desc', defs[user.role] ? defs[user.role].description : '');

    var permsEl = document.getElementById('view-user-permissions');
    if (permsEl && window.AIAC_MOCK_DATA.getRolePermissions) {
      permsEl.innerHTML = window.AIAC_MOCK_DATA.getRolePermissions(user.role).map(function (p) {
        return '<span class="px-2 py-0.5 rounded bg-[#f1f5f9] dark:bg-[#111a2e] text-[#475569] dark:text-[#94a3b8] border border-[#e2e8f0] dark:border-[#1e293b]">' + escapeHtml(p) + '</span>';
      }).join('');
    }

    openModal('view-user-modal', opener);
  }

  // B. Edit User
  function openEditModal(userId, opener) {
    var user = findUserById(userId);
    if (!user) return;

    setValue('edit-user-id', user.id);
    setValue('edit-user-name', user.full_name || '');
    setValue('edit-user-email', user.email || '');
    setValue('edit-user-usn', user.usn_or_employee_id || '');
    setValue('edit-user-dept', user.department || '');
    setValue('edit-user-pod', user.pod || 'All Pods / Cross-Lab');

    ['edit-user-name', 'edit-user-email', 'edit-user-usn'].forEach(clearError);
    openModal('edit-user-modal', opener);
  }

  function handleEditUser(e) {
    e.preventDefault();
    var user = findUserById(getValue('edit-user-id'));
    if (!user) return;

    var name = getValue('edit-user-name').trim();
    var email = getValue('edit-user-email').trim();
    var usn = getValue('edit-user-usn').trim().toUpperCase();
    var dept = getValue('edit-user-dept').trim();
    var pod = getValue('edit-user-pod');

    if (!validateUserFields('edit-user', name, email, usn, user.id)) return;

    // Only the editable profile fields are touched; role, status, id, created_at
    // and the registration information are deliberately left unchanged.
    user.full_name = name;
    user.email = email;
    user.usn_or_employee_id = usn;
    user.department = dept;
    user.pod = pod;

    applyFiltersAndRender();
    closeModal('edit-user-modal');
    toast('Profile updated for ' + escapeHtml(user.full_name) + ' (demo, in-memory only).', '✓');
  }

  // C. Change Role
  function openChangeRoleModal(userId, opener) {
    var user = findUserById(userId);
    if (!user) return;

    if (user.status === 'pending') {
      toast('Approve ' + escapeHtml(user.full_name) + ' before changing their role.', '!');
      return;
    }

    setValue('change-role-user-id', user.id);
    setText('role-modal-user-name', user.full_name);
    setText('role-modal-user-email', user.email + ' (Current: ' + user.role + ')');

    var radios = document.querySelectorAll('input[name="assigned_role"]');
    radios.forEach(function (r) { r.checked = r.value === user.role; });

    renderRolePermissionsPreview(user.role);
    updateRoleBlockState();
    openModal('change-role-modal', opener);
  }

  function renderRolePermissionsPreview(roleName) {
    var previewEl = document.getElementById('role-preview-permissions');
    if (!previewEl || !window.AIAC_MOCK_DATA.getRolePermissions) return;
    previewEl.innerHTML = window.AIAC_MOCK_DATA.getRolePermissions(roleName).map(function (p) {
      return '<span class="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/50">' + escapeHtml(p) + '</span>';
    }).join('');
  }

  /** Shows why the selected role change is blocked and disables the submit button. */
  function updateRoleBlockState() {
    var user = findUserById(getValue('change-role-user-id'));
    var selected = document.querySelector('input[name="assigned_role"]:checked');
    var errorEl = document.getElementById('role-modal-error');
    var submitBtn = document.querySelector('#change-role-form button[type="submit"]');
    if (!user || !selected || !errorEl) return;

    var reason = getRoleBlockReason(user, selected.value);
    errorEl.textContent = reason;
    errorEl.classList.toggle('hidden', !reason);
    if (submitBtn) submitBtn.disabled = !!reason;
  }

  function handleChangeRole(e) {
    e.preventDefault();
    var user = findUserById(getValue('change-role-user-id'));
    var selected = document.querySelector('input[name="assigned_role"]:checked');
    if (!user || !selected) return;

    var newRole = selected.value;
    var reason = getRoleBlockReason(user, newRole);
    if (reason) {
      updateRoleBlockState();
      return;
    }
    if (newRole === user.role) {
      closeModal('change-role-modal');
      return;
    }

    user.role = newRole;
    applyFiltersAndRender();
    closeModal('change-role-modal');
    toast('Demo: role set to ' + escapeHtml(newRole) + ' for ' + escapeHtml(user.full_name) + '.', '✓');
  }

  // D. Status confirmation (approve / activate / deactivate / suspend)
  function openStatusConfirmModal(userId, action, opener) {
    var user = findUserById(userId);
    var def = STATUS_ACTIONS[action];
    if (!user || !def) return;

    pendingStatusAction = { userId: user.id, action: action };

    setText('status-modal-title', def.title);

    var messageEl = document.getElementById('status-modal-message');
    if (messageEl) {
      messageEl.innerHTML =
        'Are you sure you want to <strong class="text-[#091124] dark:text-white uppercase font-mono">' + escapeHtml(def.verb) + '</strong> ' +
        'the account of <strong>' + escapeHtml(user.full_name) + '</strong> (' + escapeHtml(user.email) + ')? ' +
        'Status will change from ' + escapeHtml(STATUS_LABELS[user.status] || user.status) + ' to ' + escapeHtml(STATUS_LABELS[def.to]) + '. This is a temporary demo change.';
    }

    var reason = getStatusBlockReason(user, action);
    var errorEl = document.getElementById('status-modal-error');
    if (errorEl) {
      errorEl.textContent = reason;
      errorEl.classList.toggle('hidden', !reason);
    }

    var confirmBtn = document.getElementById('confirm-status-btn');
    if (confirmBtn) {
      confirmBtn.textContent = def.confirm;
      confirmBtn.disabled = !!reason;
    }

    openModal('status-confirm-modal', opener);
  }

  function handleConfirmStatus() {
    if (!pendingStatusAction) return;
    var user = findUserById(pendingStatusAction.userId);
    var def = STATUS_ACTIONS[pendingStatusAction.action];
    if (!user || !def) return;

    if (getStatusBlockReason(user, pendingStatusAction.action)) return;

    user.status = def.to;
    applyFiltersAndRender();
    closeModal('status-confirm-modal');
    toast(escapeHtml(user.full_name) + ' is now ' + escapeHtml(STATUS_LABELS[user.status]) + ' (demo).', '✓');
  }

  // E. Add User
  function resetAddUserForm() {
    var form = document.getElementById('add-user-form');
    if (form) form.reset();
    ['add-user-name', 'add-user-email', 'add-user-usn'].forEach(clearError);
  }

  function handleAddUser(e) {
    e.preventDefault();

    var name = getValue('add-user-name').trim();
    var email = getValue('add-user-email').trim();
    var usn = getValue('add-user-usn').trim().toUpperCase();
    var dept = getValue('add-user-dept').trim();
    var pod = getValue('add-user-pod') || 'All Pods / Cross-Lab';
    var role = getValue('add-user-role') || 'Student';
    var status = getValue('add-user-status') || 'active';

    if (!validateUserFields('add-user', name, email, usn, null)) return;

    // Never trust option values blindly, even in a demo
    if (VALID_ROLES.indexOf(role) === -1) role = 'Student';
    if (status !== 'active' && status !== 'pending') status = 'pending';

    var newUser = {
      id: generateDemoId(),
      full_name: name,
      email: email,
      usn_or_employee_id: usn,
      role: role,
      department: dept,
      pod: pod,
      status: status,
      created_at: new Date().toISOString(),
      account_category: null,
      research_interests: '',
      terms_accepted: null,
      terms_accepted_at: null
    };

    usersState.unshift(newUser);
    settings.currentPage = 1;
    applyFiltersAndRender();
    resetAddUserForm();
    closeModal('add-user-modal');
    toast('Fictional user ' + escapeHtml(newUser.full_name) + ' added to the demo store (in-memory only).', '✓');
  }

  // ---------------------------------------------------------------------------
  // 9. Validation & Helpers
  // ---------------------------------------------------------------------------

  /** Shared validation for add/edit forms. prefix is 'add-user' or 'edit-user'. */
  function validateUserFields(prefix, name, email, usn, ignoreUserId) {
    var valid = true;
    ['name', 'email', 'usn'].forEach(function (f) { clearError(prefix + '-' + f); });

    if (!name || name.length < 3) {
      setError(prefix + '-name', 'Full name (min 3 characters) is required.');
      valid = false;
    }

    if (!email) {
      setError(prefix + '-email', 'Institutional email is required.');
      valid = false;
    } else if (!isValidEmail(email)) {
      setError(prefix + '-email', 'Please enter a valid email address.');
      valid = false;
    } else if (findDuplicate('email', email, ignoreUserId)) {
      setError(prefix + '-email', 'This email address is already used by another user.');
      valid = false;
    }

    if (usn && findDuplicate('usn', usn, ignoreUserId)) {
      setError(prefix + '-usn', 'This USN / Employee ID is already assigned to another user.');
      valid = false;
    }

    return valid;
  }

  /** Case-insensitive duplicate lookup for email or USN / Employee ID. */
  function findDuplicate(kind, value, ignoreUserId) {
    var needle = String(value).trim().toLowerCase();
    for (var i = 0; i < usersState.length; i++) {
      var u = usersState[i];
      if (ignoreUserId && u.id === ignoreUserId) continue;
      var existing = kind === 'email' ? u.email : u.usn_or_employee_id;
      if (existing && String(existing).trim().toLowerCase() === needle) return u;
    }
    return null;
  }

  /** Collision-resistant demo ID (timestamp + counter, re-checked against existing IDs). */
  function generateDemoId() {
    var id;
    do {
      demoIdCounter++;
      id = 'usr-demo-' + Date.now().toString(36) + '-' + demoIdCounter.toString(36);
    } while (findUserById(id));
    return id;
  }

  function findUserById(id) {
    for (var i = 0; i < usersState.length; i++) {
      if (usersState[i].id === id) return usersState[i];
    }
    return null;
  }

  function toast(htmlSafeMessage, icon) {
    // showAdminToast inserts the message as HTML, so callers pass pre-escaped text.
    if (window.showAdminToast) window.showAdminToast(htmlSafeMessage, icon);
  }

  function getInitials(name) {
    if (!name) return 'U';
    var parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  function getRoleBadgeHtml(role) {
    var badgeClasses = {
      Admin: 'badge-role-admin',
      Faculty: 'badge-role-faculty',
      'Pod Lead': 'badge-role-lead',
      Scholar: 'badge-role-scholar',
      Student: 'badge-role-student'
    };
    var cls = badgeClasses[role] || 'badge-role-student';
    return '<span class="admin-badge ' + cls + '">' + escapeHtml(role) + '</span>';
  }

  function getStatusBadgeHtml(status) {
    var map = {
      active: { cls: 'admin-badge-active', dot: 'bg-emerald-500' },
      pending: { cls: 'admin-badge-pending', dot: 'bg-amber-500' },
      inactive: { cls: 'admin-badge-inactive', dot: 'bg-slate-400' },
      suspended: { cls: 'admin-badge-suspended', dot: 'bg-red-500' }
    };
    var entry = map[status] || map.inactive;
    return '<span class="admin-badge ' + entry.cls + '"><span class="w-1.5 h-1.5 rounded-full ' + entry.dot + '"></span>' + escapeHtml(STATUS_LABELS[status] || String(status)) + '</span>';
  }

  function formatDate(isoDate) {
    if (!isoDate) return '--';
    var d = new Date(isoDate);
    if (isNaN(d.getTime())) return String(isoDate);
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  }

  function formatDateTime(isoDate) {
    if (!isoDate) return '--';
    var d = new Date(isoDate);
    return isNaN(d.getTime()) ? String(isoDate) : d.toLocaleString();
  }

  function isValidEmail(email) {
    return /^[^\s@<>"'`,;:()\[\]\\]+@[^\s@<>"'`,;:()\[\]\\]+\.[^\s@<>"'`,;:()\[\]\\]+$/.test(email);
  }

  function setError(fieldId, msg) {
    var errEl = document.getElementById(fieldId + '-error');
    var inputEl = document.getElementById(fieldId);
    if (errEl) {
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    }
    if (inputEl) {
      inputEl.classList.add('border-red-500');
      inputEl.setAttribute('aria-invalid', 'true');
      if (errEl) inputEl.setAttribute('aria-describedby', errEl.id);
    }
  }

  function clearError(fieldId) {
    var errEl = document.getElementById(fieldId + '-error');
    var inputEl = document.getElementById(fieldId);
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
    if (inputEl) {
      inputEl.classList.remove('border-red-500');
      inputEl.removeAttribute('aria-invalid');
    }
  }

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function setHtml(id, html) {
    var el = document.getElementById(id);
    if (el) el.innerHTML = html;
  }

  function setValue(id, value) {
    var el = document.getElementById(id);
    if (el) el.value = value;
  }

  function getValue(id) {
    var el = document.getElementById(id);
    return el ? el.value : '';
  }

  function cssEscape(value) {
    return String(value).replace(/["\\]/g, '\\$&');
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
})();
