/**
 * AIAC Research Centre - Static Projects Registry Renderer
 *
 * Powers projects.html using the local static PROJECTS_DATA dataset so the
 * page runs completely on GitHub Pages without a FastAPI backend or auth.
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const api = window.aiacApi || {};
    const escapeHtml =
      api.escapeHtml ||
      function (value) {
        if (value === null || value === undefined) return '';
        return String(value)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      };

    const sanitizeHttpUrl =
      api.sanitizeHttpUrl ||
      function (url) {
        if (typeof url !== 'string') return null;
        const trimmed = url.trim();
        if (!trimmed || !/^https?:\/\/[^\s]+$/i.test(trimmed)) return null;
        return trimmed;
      };

    const allProjects =
      typeof PROJECTS_DATA !== 'undefined' && Array.isArray(PROJECTS_DATA)
        ? PROJECTS_DATA.slice()
        : [];

    let currentStatus = 'All';
    let currentPod = 'All';
    let currentCycle = 'All';
    let searchQuery = '';
    let currentPage = 1;
    const pageLimit = 12;
    let searchTimer = null;

    const grid = document.getElementById('projects-grid');
    const detailContainer = document.getElementById('project-detail-panel');
    const loadingEl = document.getElementById('projects-loading');
    const errorEl = document.getElementById('projects-error');
    const emptyState = document.getElementById('empty-state');
    const emptyMsgEl = document.getElementById('projects-empty-message');
    const filterBtns = document.querySelectorAll('.filter-btn');
    const podSelect = document.getElementById('pod-filter');
    const cycleSelect = document.getElementById('cycle-filter');
    const searchInput = document.getElementById('search-input');
    const countAllEl = document.getElementById('count-all');
    const statTotalEl = document.getElementById('stat-total-projects');
    const statReposEl = document.getElementById('stat-open-repos');
    const statProposedEl = document.getElementById('stat-proposed-projects');
    const paginationEl = document.getElementById('projects-pagination');
    const paginationInfoEl = document.getElementById('projects-pagination-info');
    const prevBtn = document.getElementById('projects-prev-page');
    const nextBtn = document.getElementById('projects-next-page');

    if (!grid) return;

    if (loadingEl) loadingEl.classList.add('hidden');
    if (errorEl) errorEl.classList.add('hidden');

    function getStatusBadge(status) {
      switch (status) {
        case 'Active':
          return 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/50';
        case 'Validating':
          return 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/50';
        case 'Proposed':
          return 'bg-zinc-100 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700';
        case 'Completed':
          return 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50';
        case 'Published':
          return 'bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-900/50';
        default:
          return 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200';
      }
    }

    function updateRegistryStatistics() {
      const totalCount = allProjects.length;
      const repoCount = allProjects.filter((p) =>
        Boolean(sanitizeHttpUrl((p.links && p.links.code) || p.code_url))
      ).length;
      const proposedCount = allProjects.filter(
        (p) => String(p.status || '').toLowerCase() === 'proposed'
      ).length;

      if (countAllEl) countAllEl.textContent = String(totalCount);
      if (statTotalEl) statTotalEl.textContent = String(totalCount);
      if (statReposEl) statReposEl.textContent = String(repoCount);
      if (statProposedEl) statProposedEl.textContent = String(proposedCount);
    }

    function renderPodOrCategoryMarkup(p) {
      if (p.podId && p.podName) {
        const label = p.podBadge ? `${p.podBadge} · ${p.podName}` : p.podName;
        return `<a href="pod.html?id=${encodeURIComponent(p.podId)}" class="text-[11px] font-mono text-blue-600 dark:text-blue-400 hover:underline font-medium">${escapeHtml(label)}</a>`;
      }
      const fallbackCategory = p.category || 'Foundational Development Project';
      return `<span class="text-[11px] font-mono text-blue-600 dark:text-blue-400 font-medium">${escapeHtml(fallbackCategory)}</span>`;
    }

    function renderCard(p) {
      const podMarkup = renderPodOrCategoryMarkup(p);
      const techStack = Array.isArray(p.techStack)
        ? p.techStack
        : Array.isArray(p.tech_stack)
          ? p.tech_stack
          : [];
      const techTags =
        techStack.length > 0
          ? techStack
              .map(
                (t) =>
                  `<span class="px-2 py-0.5 rounded bg-[#f3f4f6] dark:bg-[#17181f] border border-[#e5e7eb] dark:border-[#222222]">${escapeHtml(t)}</span>`
              )
              .join('')
          : '<span class="text-[11px] text-[#9ca3af] dark:text-[#555b68]">Stack pending</span>';

      const codeUrl = sanitizeHttpUrl((p.links && p.links.code) || p.code_url);
      const reportUrl = sanitizeHttpUrl((p.links && p.links.report) || p.report_url);
      const demoUrl = sanitizeHttpUrl((p.links && p.links.demo) || p.demo_url);

      const linkItems = [];
      if (codeUrl) {
        linkItems.push(
          `<a href="${escapeHtml(codeUrl)}" target="_blank" rel="noopener noreferrer" class="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-medium hover:translate-x-0.5 transition"><span>View on GitHub</span><span>↗</span></a>`
        );
      }
      if (reportUrl) {
        linkItems.push(
          `<a href="${escapeHtml(reportUrl)}" target="_blank" rel="noopener noreferrer" class="text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-medium hover:translate-x-0.5 transition"><span>Report</span><span>↗</span></a>`
        );
      }
      if (demoUrl) {
        linkItems.push(
          `<a href="${escapeHtml(demoUrl)}" target="_blank" rel="noopener noreferrer" class="text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 font-medium hover:translate-x-0.5 transition"><span>Demo</span><span>↗</span></a>`
        );
      }

      const detailHref = p.slug
        ? `projects.html?slug=${encodeURIComponent(p.slug)}`
        : p.id
          ? `projects.html?id=${encodeURIComponent(p.id)}`
          : '';

      if (detailHref && (Array.isArray(p.features) || Array.isArray(p.implementedFeatures) || p.scopeNote)) {
        linkItems.unshift(
          `<a href="${detailHref}" class="text-[#6b7280] dark:text-[#9ca3af] hover:text-[#090a0f] dark:hover:text-white transition">Details</a>`
        );
      }

      const linksMarkup = linkItems.join('');
      const titleMarkup = detailHref
        ? `<a href="${detailHref}" class="hover:text-blue-600 dark:hover:text-blue-400 transition">${escapeHtml(p.title || 'Untitled Project')}</a>`
        : escapeHtml(p.title || 'Untitled Project');

      const footerMeta = p.cycle || p.category || '';

      return `
        <article class="spotlight-card pod-editorial-card p-7 rounded-xl bg-white dark:bg-[#111216] border border-[#e5e7eb] dark:border-[#1e2027] flex flex-col justify-between shadow-sm hover:shadow-lg hover:-translate-y-1 transition duration-300">
          <div>
            <div class="flex items-center justify-between mb-3 gap-2">
              ${podMarkup}
              <span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded border font-semibold ${getStatusBadge(p.status)}">
                ${escapeHtml(p.status || 'Unknown')}
              </span>
            </div>

            <h2 class="text-base font-medium text-[#090a0f] dark:text-white mb-2 leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition">
              ${titleMarkup}
            </h2>

            <p class="text-xs text-[#4b5563] dark:text-[#9ca3af] leading-relaxed mb-5">
              ${escapeHtml(p.objective || 'Objective description pending.')}
            </p>
          </div>

          <div>
            <div class="flex flex-wrap gap-1.5 mb-4 text-[11px] font-mono text-[#6b7280] dark:text-[#808695]">
              ${techTags}
            </div>

            <div class="pt-4 border-t border-[#f3f4f6] dark:border-[#181a22] flex items-center justify-between gap-3 text-xs font-mono">
              <span class="text-[11px] text-[#9ca3af] dark:text-[#555b68]">${escapeHtml(footerMeta)}</span>
              <div class="flex items-center gap-3 flex-wrap justify-end">
                ${linksMarkup}
              </div>
            </div>
          </div>
        </article>
      `;
    }

    function renderFeatureList(title, items) {
      if (!Array.isArray(items) || items.length === 0) return '';
      const rows = items
        .map(
          (item) =>
            `<li class="text-xs text-[#4b5563] dark:text-[#9ca3af] leading-relaxed flex items-start gap-2"><span class="text-blue-500 mt-0.5">•</span><span>${escapeHtml(item)}</span></li>`
        )
        .join('');
      return `
        <div class="mt-4 pt-4 border-t border-blue-200/70 dark:border-blue-900/40">
          <div class="text-[11px] font-mono uppercase text-[#6b7280] dark:text-[#808695] mb-2">
            ${escapeHtml(title)}
          </div>
          <ul class="space-y-1.5">${rows}</ul>
        </div>
      `;
    }

    function updatePagination(page, totalPages, total) {
      if (!paginationEl) return;
      if (totalPages <= 1) {
        paginationEl.classList.add('hidden');
        return;
      }

      paginationEl.classList.remove('hidden');
      if (paginationInfoEl) {
        paginationInfoEl.textContent = `Page ${page} of ${totalPages} (${total} projects)`;
      }
      if (prevBtn) prevBtn.disabled = page <= 1;
      if (nextBtn) nextBtn.disabled = page >= totalPages;
    }

    function matchesSearch(p, query) {
      if (!query) return true;
      const q = query.toLowerCase();
      const title = String(p.title || '').toLowerCase();
      const objective = String(p.objective || '').toLowerCase();
      const tech = Array.isArray(p.techStack)
        ? p.techStack.join(' ').toLowerCase()
        : '';
      const category = String(p.category || '').toLowerCase();
      const podName = String(p.podName || '').toLowerCase();
      return (
        title.includes(q) ||
        objective.includes(q) ||
        tech.includes(q) ||
        category.includes(q) ||
        podName.includes(q)
      );
    }

    function filterProjects() {
      return allProjects.filter((p) => {
        if (
          currentStatus !== 'All' &&
          String(p.status || '').toLowerCase() !== currentStatus.toLowerCase()
        ) {
          return false;
        }
        if (currentPod === 'unassigned') {
          if (p.podId) return false;
        } else if (currentPod !== 'All') {
          if (p.podId !== currentPod) return false;
        }
        if (currentCycle !== 'All' && p.cycle !== currentCycle) {
          return false;
        }
        if (!matchesSearch(p, searchQuery.trim())) {
          return false;
        }
        return true;
      });
    }

    function loadProjects() {
      const filtered = filterProjects();
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / pageLimit));
      if (currentPage > totalPages) currentPage = totalPages;

      const startIdx = (currentPage - 1) * pageLimit;
      const pageItems = filtered.slice(startIdx, startIdx + pageLimit);

      if (pageItems.length === 0) {
        grid.innerHTML = '';
        if (emptyMsgEl) {
          const hasFilters =
            currentStatus !== 'All' ||
            currentPod !== 'All' ||
            currentCycle !== 'All' ||
            searchQuery.trim() !== '';
          emptyMsgEl.textContent = hasFilters
            ? 'No projects match the selected filter criteria.'
            : 'No research projects have been published yet.';
        }
        if (emptyState) emptyState.classList.remove('hidden');
        if (paginationEl) paginationEl.classList.add('hidden');
        return;
      }

      if (emptyState) emptyState.classList.add('hidden');
      grid.innerHTML = pageItems.map(renderCard).join('');
      updatePagination(currentPage, totalPages, total);
    }

    function loadSingleProjectDetailIfRequested() {
      if (!detailContainer) return;
      const urlParams = new URLSearchParams(window.location.search);
      const requestedSlug = urlParams.get('slug');
      const requestedId = urlParams.get('id');

      if (!requestedSlug && !requestedId) {
        detailContainer.classList.add('hidden');
        return;
      }

      const detail = allProjects.find((p) =>
        requestedSlug ? p.slug === requestedSlug : p.id === requestedId
      );

      if (!detail) {
        detailContainer.innerHTML = `
          <div class="mb-8 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs font-mono text-amber-800 dark:text-amber-300 flex items-center justify-between gap-4">
            <span>Requested research project could not be found.</span>
            <a href="projects.html" class="underline flex-shrink-0">View all projects</a>
          </div>
        `;
        detailContainer.classList.remove('hidden');
        return;
      }

      const featuresMarkup = [
        renderFeatureList('Key Features', detail.features),
        renderFeatureList('Implemented Database Layer', detail.implementedFeatures),
        renderFeatureList('Intended Application Scope', detail.intendedFeatures),
      ].join('');

      const scopeMarkup = detail.scopeNote
        ? `<div class="mt-4 pt-4 border-t border-blue-200/70 dark:border-blue-900/40 text-xs text-[#4b5563] dark:text-[#9ca3af] leading-relaxed">
             <span class="font-mono uppercase text-[10px] text-[#6b7280] dark:text-[#808695] block mb-1">Scope &amp; Verification Note</span>
             ${escapeHtml(detail.scopeNote)}
           </div>`
        : '';

      const statusNoteMarkup = detail.statusNote
        ? `<div class="mt-2 text-[11px] font-mono text-[#6b7280] dark:text-[#808695]">${escapeHtml(detail.statusNote)}</div>`
        : '';

      detailContainer.innerHTML = `
        <div class="mb-8 p-6 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50">
          <div class="flex items-center justify-between gap-4 mb-3">
            <span class="text-[11px] font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400 font-semibold">
              Selected Project Detail
            </span>
            <a href="projects.html" class="text-xs font-mono text-[#6b7280] dark:text-[#9ca3af] hover:text-[#090a0f] dark:hover:text-white">
              Clear Selection ×
            </a>
          </div>
          ${renderCard(detail)}
          ${statusNoteMarkup}
          ${featuresMarkup}
          ${scopeMarkup}
        </div>
      `;
      detailContainer.classList.remove('hidden');
    }

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterBtns.forEach((b) => {
          b.classList.remove('bg-[#090a0f]', 'text-white', 'dark:bg-white', 'dark:text-black', 'font-semibold');
          b.classList.add('bg-white', 'dark:bg-[#111216]', 'text-[#4b5563]', 'dark:text-[#9ca3af]', 'hover:text-[#090a0f]', 'dark:hover:text-white');
        });

        btn.classList.add('bg-[#090a0f]', 'text-white', 'dark:bg-white', 'dark:text-black', 'font-semibold');
        btn.classList.remove('bg-white', 'dark:bg-[#111216]', 'text-[#4b5563]', 'dark:text-[#9ca3af]', 'hover:text-[#090a0f]', 'dark:hover:text-white');

        currentStatus = btn.getAttribute('data-status') || 'All';
        currentPage = 1;
        loadProjects();
      });
    });

    if (podSelect) {
      podSelect.addEventListener('change', (e) => {
        currentPod = e.target.value || 'All';
        currentPage = 1;
        loadProjects();
      });
    }

    if (cycleSelect) {
      cycleSelect.addEventListener('change', (e) => {
        currentCycle = e.target.value || 'All';
        currentPage = 1;
        loadProjects();
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value || '';
        currentPage = 1;
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(loadProjects, 150);
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage -= 1;
          loadProjects();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        currentPage += 1;
        loadProjects();
      });
    }

    updateRegistryStatistics();
    loadSingleProjectDetailIfRequested();
    loadProjects();
  });
})();
