/**
 * ============================================================================
 * AIAC Research Centre - User Management Controller
 * Phase 4 Member 2 Module: Search, Filtering, Sorting, Pagination & Modals
 * ============================================================================
 * 
 * PURPOSE:
 * Manages the User Management interface for the AIAC Admin Portal:
 * - Dynamic calculation of user summary statistics (Total, Active, Pending, Inactive)
 * - In-memory user table search, multi-column filtering, and sorting
 * - Pagination controls
 * - Modal workflows: View User Details, Edit User, Change Role, Add User
 * - Status activation/deactivation confirmation flow
 * - Seamless integration with Phase 1 AIAC_MOCK_DATA store
 * ============================================================================
 */

(function () {
  'use strict';

  // 1. In-Memory User State (Initialized from Phase 1 Mock Data Store)
  var usersState = [];
  var currentFilteredUsers = [];
  var selectedUserForModal = null;

  // 2. Query, Filter, Sort & Pagination Settings
  var settings = {
    searchQuery: '',
    roleFilter: 'all',
    statusFilter: 'all',
    sortBy: 'date-desc',
    currentPage: 1,
    pageSize: 8
  };

  document.addEventListener('DOMContentLoaded', function () {
    // Check if AIAC_MOCK_DATA is loaded
    if (typeof window.AIAC_MOCK_DATA === 'undefined') {
      console.error('[AIAC User Management] AIAC_MOCK_DATA engine not found. Ensure admin-mock-data.js is loaded.');
      return;
    }

    // Load initial users
    usersState = window.AIAC_MOCK_DATA.getUsers();

    // Initialize UI components and listeners
    initEventListeners();
    applyFiltersAndRender();
  });

  /**
   * 3. Event Listeners Initializer
   */
  function initEventListeners() {
    // Search input listener (debounced for smoothness)
    var searchInput = document.getElementById('user-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function (e) {
        settings.searchQuery = e.target.value.trim().toLowerCase();
        settings.currentPage = 1;
        applyFiltersAndRender();
      });
    }

    // Role filter dropdown
    var roleFilter = document.getElementById('role-filter');
    if (roleFilter) {
      roleFilter.addEventListener('change', function (e) {
        settings.roleFilter = e.target.value;
        settings.currentPage = 1;
        applyFiltersAndRender();
      });
    }

    // Status filter dropdown
    var statusFilter = document.getElementById('status-filter');
    if (statusFilter) {
      statusFilter.addEventListener('change', function (e) {
        settings.statusFilter = e.target.value;
        settings.currentPage = 1;
        applyFiltersAndRender();
      });
    }

    // Sort selector dropdown
    var sortSelect = document.getElementById('sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', function (e) {
        settings.sortBy = e.target.value;
        applyFiltersAndRender();
      });
    }

    // Reset filters buttons
    var clearFiltersBtn = document.getElementById('clear-filters-btn');
    var emptyResetBtn = document.getElementById('empty-reset-btn');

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

    if (clearFiltersBtn) clearFiltersBtn.addEventListener('click', resetFilters);
    if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetFilters);

    // Modal close buttons (universal)
    var closeButtons = document.querySelectorAll('.close-modal-btn');
    closeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var modalId = btn.getAttribute('data-modal');
        if (modalId) {
          closeModal(modalId);
        }
      });
    });

    // Close modal on backdrop click
    var modalBackdrops = document.querySelectorAll('.admin-modal-backdrop');
    modalBackdrops.forEach(function (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) {
          backdrop.classList.remove('open');
        }
      });
    });

    // Close modal on Escape key
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        modalBackdrops.forEach(function (backdrop) {
          backdrop.classList.remove('open');
        });
      }
    });

    // Open Add User Modal Button
    var openAddUserBtn = document.getElementById('open-add-user-btn');
    if (openAddUserBtn) {
      openAddUserBtn.addEventListener('click', function () {
        openModal('add-user-modal');
      });
    }

    // Add User Form Submission
    var addUserForm = document.getElementById('add-user-form');
    if (addUserForm) {
      addUserForm.addEventListener('submit', handleAddUser);
    }

    // Edit User Form Submission
    var editUserForm = document.getElementById('edit-user-form');
    if (editUserForm) {
      editUserForm.addEventListener('submit', handleEditUser);
    }

    // Change Role Form Submission
    var changeRoleForm = document.getElementById('change-role-form');
    if (changeRoleForm) {
      changeRoleForm.addEventListener('submit', handleChangeRole);

      // Listen to radio changes to preview permissions live
      var roleRadios = changeRoleForm.querySelectorAll('input[name="assigned_role"]');
      roleRadios.forEach(function (radio) {
        radio.addEventListener('change', function () {
          renderRolePermissionsPreview(radio.value);
        });
      });
    }

    // Status Confirmation Button
    var confirmStatusBtn = document.getElementById('confirm-status-btn');
    if (confirmStatusBtn) {
      confirmStatusBtn.addEventListener('click', handleToggleStatus);
    }
  }

  /**
   * 4. Summary Statistics Calculator (Dynamically evaluated from in-memory state)
   */
  function updateSummaryCards() {
    var total = usersState.length;
    var active = 0;
    var pending = 0;
    var inactive = 0;

    usersState.forEach(function (user) {
      if (user.status === 'active') {
        active++;
      } else if (user.status === 'pending') {
        pending++;
      } else if (user.status === 'suspended' || user.status === 'inactive') {
        inactive++;
      }
    });

    var totalEl = document.getElementById('stat-total-users');
    var activeEl = document.getElementById('stat-active-users');
    var pendingEl = document.getElementById('stat-pending-users');
    var inactiveEl = document.getElementById('stat-inactive-users');

    if (totalEl) totalEl.textContent = total;
    if (activeEl) activeEl.textContent = active;
    if (pendingEl) pendingEl.textContent = pending;
    if (inactiveEl) inactiveEl.textContent = inactive;
  }

  /**
   * 5. Filters, Search & Sort Pipeline
   */
  function applyFiltersAndRender() {
    updateSummaryCards();

    // A. Filter by search query
    var filtered = usersState.filter(function (user) {
      if (!settings.searchQuery) return true;
      var q = settings.searchQuery;
      var matchName = user.full_name && user.full_name.toLowerCase().indexOf(q) !== -1;
      var matchEmail = user.email && user.email.toLowerCase().indexOf(q) !== -1;
      var matchUsn = user.usn_or_employee_id && user.usn_or_employee_id.toLowerCase().indexOf(q) !== -1;
      var matchId = user.id && user.id.toLowerCase().indexOf(q) !== -1;
      return matchName || matchEmail || matchUsn || matchId;
    });

    // B. Filter by Role
    if (settings.roleFilter !== 'all') {
      filtered = filtered.filter(function (user) {
        return user.role === settings.roleFilter;
      });
    }

    // C. Filter by Status
    if (settings.statusFilter !== 'all') {
      filtered = filtered.filter(function (user) {
        if (settings.statusFilter === 'suspended') {
          return user.status === 'suspended' || user.status === 'inactive';
        }
        return user.status === settings.statusFilter;
      });
    }

    // D. Sort
    filtered.sort(function (a, b) {
      if (settings.sortBy === 'name-asc') {
        return (a.full_name || '').localeCompare(b.full_name || '');
      } else if (settings.sortBy === 'name-desc') {
        return (b.full_name || '').localeCompare(a.full_name || '');
      } else if (settings.sortBy === 'date-asc') {
        return new Date(a.created_at) - new Date(b.created_at);
      } else {
        // Default: date-desc
        return new Date(b.created_at) - new Date(a.created_at);
      }
    });

    currentFilteredUsers = filtered;

    // Check bounds for current page
    var totalPages = Math.ceil(currentFilteredUsers.length / settings.pageSize) || 1;
    if (settings.currentPage > totalPages) {
      settings.currentPage = totalPages;
    }

    renderTable();
    renderPagination();
  }

  /**
   * 6. Table Renderer
   */
  function renderTable() {
    var tableBody = document.getElementById('users-table-body');
    var emptyState = document.getElementById('table-empty-state');
    if (!tableBody) return;

    if (currentFilteredUsers.length === 0) {
      tableBody.innerHTML = '';
      if (emptyState) emptyState.classList.remove('hidden');
      return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    // Slice for pagination
    var startIndex = (settings.currentPage - 1) * settings.pageSize;
    var pageUsers = currentFilteredUsers.slice(startIndex, startIndex + settings.pageSize);

    tableBody.innerHTML = pageUsers.map(function (user) {
      var initials = getInitials(user.full_name);
      var roleBadge = getRoleBadgeHtml(user.role);
      var statusBadge = getStatusBadgeHtml(user.status);
      var formattedDate = formatDate(user.created_at);
      var isSuspended = user.status === 'suspended' || user.status === 'inactive';

      return (
        '<tr data-user-id="' + user.id + '">' +
          // User ID
          '<td class="font-mono text-[11px] text-[#64748b] dark:text-[#94a3b8] font-medium">' +
            user.id +
          '</td>' +

          // Full Name & Email
          '<td>' +
            '<div class="flex items-center gap-3">' +
              '<div class="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-mono text-xs font-bold flex items-center justify-center flex-shrink-0 border border-blue-200 dark:border-blue-900/60">' +
                initials +
              '</div>' +
              '<div class="min-w-0">' +
                '<div class="font-medium text-xs text-[#091124] dark:text-white truncate">' +
                  escapeHtml(user.full_name) +
                '</div>' +
                '<div class="text-[11px] font-mono text-[#64748b] dark:text-[#94a3b8] truncate">' +
                  escapeHtml(user.email) +
                '</div>' +
              '</div>' +
            '</div>' +
          '</td>' +

          // Role Badge
          '<td>' +
            roleBadge +
          '</td>' +

          // Department & Research Pod
          '<td class="text-xs text-[#64748b] dark:text-[#94a3b8]">' +
            '<div class="truncate max-w-[180px]" title="' + escapeHtml(user.pod || 'All Pods') + '">' +
              escapeHtml(user.pod || 'All Pods') +
            '</div>' +
          '</td>' +

          // Status Badge
          '<td>' +
            statusBadge +
          '</td>' +

          // Registration Date
          '<td class="text-xs font-mono text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">' +
            formattedDate +
          '</td>' +

          // Row Actions
          '<td class="text-right">' +
            '<div class="inline-flex items-center gap-1">' +
              // View Button
              '<button type="button" class="btn-action-view admin-btn-icon" data-id="' + user.id + '" title="View complete details">' +
                '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>' +
              '</button>' +

              // Edit Button
              '<button type="button" class="btn-action-edit admin-btn-icon" data-id="' + user.id + '" title="Edit user profile">' +
                '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>' +
              '</button>' +

              // Change Role Button
              '<button type="button" class="btn-action-role admin-btn-icon" data-id="' + user.id + '" title="Manage account role">' +
                '<svg class="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>' +
              '</button>' +

              // Status Toggle Button (Activate/Deactivate)
              '<button type="button" class="btn-action-status admin-btn-icon ' + (isSuspended ? 'text-emerald-600' : 'text-red-500') + '" data-id="' + user.id + '" title="' + (isSuspended ? 'Activate account' : 'Deactivate account') + '">' +
                (isSuspended
                  ? '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>'
                  : '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"/></svg>') +
              '</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    // Attach row action listeners
    attachRowActionListeners();
  }

  /**
   * 7. Pagination Renderer
   */
  function renderPagination() {
    var paginationInfo = document.getElementById('pagination-info');
    var paginationControls = document.getElementById('pagination-controls');
    if (!paginationInfo || !paginationControls) return;

    var total = currentFilteredUsers.length;
    var totalPages = Math.ceil(total / settings.pageSize) || 1;

    if (total === 0) {
      paginationInfo.textContent = '0 records found';
      paginationControls.innerHTML = '';
      return;
    }

    var start = (settings.currentPage - 1) * settings.pageSize + 1;
    var end = Math.min(settings.currentPage * settings.pageSize, total);

    paginationInfo.textContent = 'Showing ' + start + ' to ' + end + ' of ' + total + ' users';

    var html = '';

    // Previous Button
    html += '<button type="button" class="admin-pagination-btn" id="page-prev-btn" ' + (settings.currentPage === 1 ? 'disabled' : '') + ' aria-label="Previous page">‹</button>';

    // Numeric Buttons
    for (var i = 1; i <= totalPages; i++) {
      if (
        i === 1 ||
        i === totalPages ||
        (i >= settings.currentPage - 1 && i <= settings.currentPage + 1)
      ) {
        html += '<button type="button" class="admin-pagination-btn page-num-btn ' + (i === settings.currentPage ? 'active' : '') + '" data-page="' + i + '">' + i + '</button>';
      } else if (
        i === settings.currentPage - 2 ||
        i === settings.currentPage + 2
      ) {
        html += '<span class="px-1 text-xs text-[#64748b]">…</span>';
      }
    }

    // Next Button
    html += '<button type="button" class="admin-pagination-btn" id="page-next-btn" ' + (settings.currentPage === totalPages ? 'disabled' : '') + ' aria-label="Next page">›</button>';

    paginationControls.innerHTML = html;

    // Attach pagination listeners
    var prevBtn = document.getElementById('page-prev-btn');
    var nextBtn = document.getElementById('page-next-btn');

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        if (settings.currentPage > 1) {
          settings.currentPage--;
          renderTable();
          renderPagination();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        if (settings.currentPage < totalPages) {
          settings.currentPage++;
          renderTable();
          renderPagination();
        }
      });
    }

    var numButtons = paginationControls.querySelectorAll('.page-num-btn');
    numButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var page = parseInt(btn.getAttribute('data-page'), 10);
        if (page && page !== settings.currentPage) {
          settings.currentPage = page;
          renderTable();
          renderPagination();
        }
      });
    });
  }

  /**
   * 8. Row Action Listeners
   */
  function attachRowActionListeners() {
    // View Details
    document.querySelectorAll('.btn-action-view').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        openViewModal(id);
      });
    });

    // Edit Profile
    document.querySelectorAll('.btn-action-edit').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        openEditModal(id);
      });
    });

    // Change Role
    document.querySelectorAll('.btn-action-role').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        openChangeRoleModal(id);
      });
    });

    // Toggle Status
    document.querySelectorAll('.btn-action-status').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        openStatusConfirmModal(id);
      });
    });
  }

  /**
   * 9. Modal Handlers
   */

  // A. View User Modal
  function openViewModal(userId) {
    var user = findUserById(userId);
    if (!user) return;

    var avatarEl = document.getElementById('view-user-avatar');
    var nameEl = document.getElementById('view-user-name');
    var emailEl = document.getElementById('view-user-email');
    var idEl = document.getElementById('view-user-id');
    var roleBadgeEl = document.getElementById('view-user-role-badge');
    var statusBadgeEl = document.getElementById('view-user-status-badge');
    var usnEl = document.getElementById('view-user-usn');
    var dateEl = document.getElementById('view-user-date');
    var podEl = document.getElementById('view-user-pod');
    var permsEl = document.getElementById('view-user-permissions');

    if (avatarEl) avatarEl.textContent = getInitials(user.full_name);
    if (nameEl) nameEl.textContent = user.full_name;
    if (emailEl) emailEl.textContent = user.email;
    if (idEl) idEl.textContent = 'Account ID: ' + user.id;
    if (roleBadgeEl) roleBadgeEl.innerHTML = getRoleBadgeHtml(user.role);
    if (statusBadgeEl) statusBadgeEl.innerHTML = getStatusBadgeHtml(user.status);
    if (usnEl) usnEl.textContent = user.usn_or_employee_id || 'Not Assigned';
    if (dateEl) dateEl.textContent = new Date(user.created_at).toLocaleString();
    if (podEl) podEl.textContent = user.pod || 'All Pods / Cross-Lab';

    // Render permissions
    if (permsEl && window.AIAC_MOCK_DATA.getRolePermissions) {
      var perms = window.AIAC_MOCK_DATA.getRolePermissions(user.role);
      permsEl.innerHTML = perms.map(function (p) {
        return '<span class="px-2 py-0.5 rounded bg-[#f1f5f9] dark:bg-[#111a2e] text-[#475569] dark:text-[#94a3b8] border border-[#e2e8f0] dark:border-[#1e293b]">' + escapeHtml(p) + '</span>';
      }).join('');
    }

    openModal('view-user-modal');
  }

  // B. Edit User Modal
  function openEditModal(userId) {
    var user = findUserById(userId);
    if (!user) return;

    selectedUserForModal = user;

    var idField = document.getElementById('edit-user-id');
    var nameField = document.getElementById('edit-user-name');
    var emailField = document.getElementById('edit-user-email');
    var usnField = document.getElementById('edit-user-usn');
    var podField = document.getElementById('edit-user-pod');

    if (idField) idField.value = user.id;
    if (nameField) nameField.value = user.full_name || '';
    if (emailField) emailField.value = user.email || '';
    if (usnField) usnField.value = user.usn_or_employee_id || '';
    if (podField) podField.value = user.pod || 'All Pods / Cross-Lab';

    clearError('edit-user-name');
    clearError('edit-user-email');

    openModal('edit-user-modal');
  }

  function handleEditUser(e) {
    e.preventDefault();
    if (!selectedUserForModal) return;

    var nameField = document.getElementById('edit-user-name');
    var emailField = document.getElementById('edit-user-email');
    var usnField = document.getElementById('edit-user-usn');
    var podField = document.getElementById('edit-user-pod');

    var name = nameField ? nameField.value.trim() : '';
    var email = emailField ? emailField.value.trim() : '';
    var usn = usnField ? usnField.value.trim().toUpperCase() : '';
    var pod = podField ? podField.value : 'All Pods / Cross-Lab';

    var isValid = true;
    if (!name) {
      setError('edit-user-name', 'Full name is required.');
      isValid = false;
    }
    if (!email || !isValidEmail(email)) {
      setError('edit-user-email', 'Valid institutional email is required.');
      isValid = false;
    }

    if (!isValid) return;

    // Update in-memory user
    selectedUserForModal.full_name = name;
    selectedUserForModal.email = email;
    selectedUserForModal.usn_or_employee_id = usn;
    selectedUserForModal.pod = pod;

    closeModal('edit-user-modal');
    applyFiltersAndRender();

    if (window.showAdminToast) {
      window.showAdminToast('User profile updated successfully.', '✓');
    }
  }

  // C. Change Role Modal
  function openChangeRoleModal(userId) {
    var user = findUserById(userId);
    if (!user) return;

    selectedUserForModal = user;

    var idField = document.getElementById('change-role-user-id');
    var nameEl = document.getElementById('role-modal-user-name');
    var emailEl = document.getElementById('role-modal-user-email');

    if (idField) idField.value = user.id;
    if (nameEl) nameEl.textContent = user.full_name;
    if (emailEl) emailEl.textContent = user.email + ' (Current: ' + user.role + ')';

    // Check matching radio button
    var radio = document.querySelector('input[name="assigned_role"][value="' + user.role + '"]');
    if (radio) {
      radio.checked = true;
    }

    renderRolePermissionsPreview(user.role);
    openModal('change-role-modal');
  }

  function renderRolePermissionsPreview(roleName) {
    var previewEl = document.getElementById('role-preview-permissions');
    if (!previewEl || !window.AIAC_MOCK_DATA.getRolePermissions) return;

    var perms = window.AIAC_MOCK_DATA.getRolePermissions(roleName);
    previewEl.innerHTML = perms.map(function (p) {
      return '<span class="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/50">' + escapeHtml(p) + '</span>';
    }).join('');
  }

  function handleChangeRole(e) {
    e.preventDefault();
    if (!selectedUserForModal) return;

    var selectedRadio = document.querySelector('input[name="assigned_role"]:checked');
    if (!selectedRadio) return;

    var newRole = selectedRadio.value;
    selectedUserForModal.role = newRole;

    closeModal('change-role-modal');
    applyFiltersAndRender();

    if (window.showAdminToast) {
      window.showAdminToast('Role updated to ' + newRole + ' for ' + selectedUserForModal.full_name, '✓');
    }
  }

  // D. Status Confirmation Modal (Activate/Deactivate)
  function openStatusConfirmModal(userId) {
    var user = findUserById(userId);
    if (!user) return;

    selectedUserForModal = user;

    var isSuspended = user.status === 'suspended' || user.status === 'inactive';
    var newAction = isSuspended ? 'activate' : 'deactivate';
    var messageEl = document.getElementById('status-modal-message');

    if (messageEl) {
      messageEl.innerHTML =
        'Are you sure you want to <strong class="text-[#091124] dark:text-white uppercase font-mono">' + newAction + '</strong> account access for <strong>' + escapeHtml(user.full_name) + '</strong> (' + user.email + ')?';
    }

    openModal('status-confirm-modal');
  }

  function handleToggleStatus() {
    if (!selectedUserForModal) return;

    var isSuspended = selectedUserForModal.status === 'suspended' || selectedUserForModal.status === 'inactive';
    selectedUserForModal.status = isSuspended ? 'active' : 'suspended';

    closeModal('status-confirm-modal');
    applyFiltersAndRender();

    if (window.showAdminToast) {
      window.showAdminToast(
        'Account status for ' + selectedUserForModal.full_name + ' changed to ' + selectedUserForModal.status + '.',
        '✓'
      );
    }
  }

  // E. Add User Modal
  function handleAddUser(e) {
    e.preventDefault();

    var nameField = document.getElementById('add-user-name');
    var emailField = document.getElementById('add-user-email');
    var usnField = document.getElementById('add-user-usn');
    var deptField = document.getElementById('add-user-dept');
    var podField = document.getElementById('add-user-pod');
    var roleField = document.getElementById('add-user-role');
    var statusField = document.getElementById('add-user-status');

    var name = nameField ? nameField.value.trim() : '';
    var email = emailField ? emailField.value.trim() : '';
    var usn = usnField ? usnField.value.trim().toUpperCase() : '';
    var pod = podField ? podField.value : 'All Pods / Cross-Lab';
    var role = roleField ? roleField.value : 'Student';
    var status = statusField ? statusField.value : 'active';

    var isValid = true;
    if (!name || name.length < 3) {
      setError('add-user-name', 'Full name (min 3 characters) is required.');
      isValid = false;
    } else {
      clearError('add-user-name');
    }

    if (!email || !isValidEmail(email)) {
      setError('add-user-email', 'Valid institutional email is required.');
      isValid = false;
    } else {
      clearError('add-user-email');
    }

    if (!isValid) return;

    // Generate new mock ID
    var newId = 'usr-' + String(usersState.length + 1).padStart(3, '0');

    var newUser = {
      id: newId,
      full_name: name,
      email: email,
      usn_or_employee_id: usn || 'EMP-TEMP-' + Math.floor(100 + Math.random() * 900),
      role: role,
      pod: pod,
      status: status,
      created_at: new Date().toISOString()
    };

    // Prepend to show immediately at top of list
    usersState.unshift(newUser);

    // Reset form and close modal
    var form = document.getElementById('add-user-form');
    if (form) form.reset();

    closeModal('add-user-modal');
    applyFiltersAndRender();

    if (window.showAdminToast) {
      window.showAdminToast('New user ' + newUser.full_name + ' added to demonstration store.', '✓');
    }
  }

  /**
   * 10. Helper Utilities
   */
  function findUserById(id) {
    for (var i = 0; i < usersState.length; i++) {
      if (usersState[i].id === id) {
        return usersState[i];
      }
    }
    return null;
  }

  function openModal(modalId) {
    var modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeModal(modalId) {
    var modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('open');
      document.body.style.overflow = '';
    }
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
    if (status === 'active') {
      return '<span class="admin-badge admin-badge-active"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Active</span>';
    } else if (status === 'pending') {
      return '<span class="admin-badge admin-badge-pending"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Pending</span>';
    } else {
      return '<span class="admin-badge admin-badge-suspended"><span class="w-1.5 h-1.5 rounded-full bg-red-500"></span>Suspended</span>';
    }
  }

  function formatDate(isoDate) {
    if (!isoDate) return '--';
    try {
      var d = new Date(isoDate);
      var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return months[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
    } catch (e) {
      return isoDate;
    }
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(email);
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
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
})();

