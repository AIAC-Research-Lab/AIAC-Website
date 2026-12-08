/**
 * AIAC Research Centre - Projects Page API Integration
 * Connects projects.html to GET /api/v1/projects with search, status/pod/cycle
 * filtering, pagination, loading, empty, and error states.
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const api = window.aiacApi;
    if (!api) return;

    const { fetchJson, escapeHtml, sanitizeHttpUrl } = api;

    let currentStatus = 'All';
    let currentPod = 'All';
    let currentCycle = 'All';
    let searchQuery = '';
    let currentPage = 1;
    const pageLimit = 12;
    let searchTimer = null;
    let activeRequestSeq = 0;

    const grid = document.getElementById('projects-grid');
    const detailContainer = document.getElementById('project-detail-panel');
    const loadingEl = document.getElementById('projects-loading');
    const errorEl = document.getElementById('projects-error');
    const errorMsgEl = document.getElementById('projects-error-message');
    const retryBtn = document.getElementById('projects-retry-btn');
    const emptyState = document.getElementById('empty-state');
    const emptyMsgEl = document.getElementById('projects-empty-message');
    const filterBtns = document.querySelectorAll('.filter-btn');
    const podSelect = document.getElementById('pod-filter');
    const cycleSelect = document.getElementById('cycle-filter');
    const searchInput = document.getElementById('search-input');
    const countAllEl = document.getElementById('count-all');
    const statTotalEl = document.getElementById('stat-total-projects');
    const statReposEl = document.getElementById('stat-open-repos');
    const paginationEl = document.getElementById('projects-pagination');
    const paginationInfoEl = document.getElementById('projects-pagination-info');
    const prevBtn = document.getElementById('projects-prev-page');
    const nextBtn = document.getElementById('projects-next-page');

    if (!grid) return;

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

    function setLoading(isLoading) {
      if (loadingEl) loadingEl.classList.toggle('hidden', !isLoading);
      if (isLoading) {
        grid.innerHTML = '';
        if (emptyState) emptyState.classList.add('hidden');
        if (errorEl) errorEl.classList.add('hidden');
        if (paginationEl) paginationEl.classList.add('hidden');
      }
    }

    function showError(message) {
      grid.innerHTML = '';
      if (emptyState) emptyState.classList.add('hidden');
      if (paginationEl) paginationEl.classList.add('hidden');
      if (errorMsgEl) errorMsgEl.textContent = message;
      if (errorEl) errorEl.classList.remove('hidden');
      if (statTotalEl) statTotalEl.textContent = '—';
      if (statReposEl) statReposEl.textContent = '—';
    }

    function renderCard(p) {
      const podSlug = p.pod && p.pod.slug ? p.pod.slug : '';
      const podLabel = p.pod && p.pod.name
        ? (p.pod.badge ? `${p.pod.badge} · ${p.pod.name}` : p.pod.name)
        : 'Research Pod';
      const podMarkup = podSlug
        ? `<a href="pod.html?id=${encodeURIComponent(podSlug)}" class="text-[11px] font-mono text-blue-600 dark:text-blue-400 hover:underline font-medium">${escapeHtml(podLabel)}</a>`
        : `<span class="text-[11px] font-mono text-blue-600 dark:text-blue-400 font-medium">${escapeHtml(podLabel)}</span>`;

      const techStack = Array.isArray(p.tech_stack) ? p.tech_stack : [];
      const techTags = techStack.length > 0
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
          `<a href="${escapeHtml(codeUrl)}" target="_blank" rel="noopener noreferrer" class="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-medium hover:translate-x-0.5 transition"><span>Code</span><span>↗</span></a>`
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

      const linksMarkup =
        linkItems.length > 0
          ? linkItems.join('')
          : '<span class="text-[#9ca3af] dark:text-[#555b68] text-[11px]">Repository In Prep</span>';

      const detailHref = p.slug
        ? `projects.html?slug=${encodeURIComponent(p.slug)}`
        : (p.id ? `projects.html?id=${encodeURIComponent(p.id)}` : '');
      const titleMarkup = detailHref
        ? `<a href="${detailHref}" class="hover:text-blue-600 dark:hover:text-blue-400 transition">${escapeHtml(p.title || 'Untitled Project')}</a>`
        : escapeHtml(p.title || 'Untitled Project');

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
              <span class="text-[11px] text-[#9ca3af] dark:text-[#555b68]">${escapeHtml(p.cycle || 'Cycle TBD')}</span>
              <div class="flex items-center gap-3 flex-wrap justify-end">
                ${linksMarkup}
              </div>
            </div>
          </div>
        </article>
      `;
    }

    function updatePagination(pagination) {
      if (!paginationEl || !pagination) return;
      const page = Number(pagination.page) || 1;
      const totalPages = Number(pagination.total_pages) || 0;
      const total = Number(pagination.total) || 0;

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

    async function loadProjects() {
      const requestSeq = ++activeRequestSeq;
      setLoading(true);

      const params = {
        page: currentPage,
        limit: pageLimit,
        sort_by: 'created_at',
        sort_order: 'desc',
      };

      if (currentStatus !== 'All') params.status = currentStatus;
      if (currentPod !== 'All') params.pod_slug = currentPod;
      if (currentCycle !== 'All') params.cycle = currentCycle;
      if (searchQuery.trim() !== '') params.search = searchQuery.trim();

      try {
        const data = await fetchJson('/api/v1/projects', params);
        if (requestSeq !== activeRequestSeq) return;

        if (!Array.isArray(data.items) || !data.pagination || typeof data.pagination !== 'object') {
          throw new Error('Received an unexpected projects payload format from the API.');
        }

        setLoading(false);

        const items = data.items;
        const total = Number(data.pagination.total) || 0;

        if (currentStatus === 'All' && currentPod === 'All' && currentCycle === 'All' && !searchQuery.trim()) {
          if (countAllEl) countAllEl.textContent = String(total);
          if (statTotalEl) statTotalEl.textContent = String(total);
        } else if (statTotalEl) {
          statTotalEl.textContent = String(total);
        }

        if (statReposEl) {
          const repoCount = items.filter((p) =>
            Boolean(sanitizeHttpUrl((p.links && p.links.code) || p.code_url))
          ).length;
          statReposEl.textContent = String(repoCount);
        }

        if (items.length === 0) {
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
        grid.innerHTML = items.map(renderCard).join('');
        updatePagination(data.pagination);
      } catch (err) {
        if (requestSeq !== activeRequestSeq) return;
        setLoading(false);
        showError(
          err && err.message
            ? err.message
            : 'Unable to load research projects from the backend.'
        );
      }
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
        searchTimer = setTimeout(loadProjects, 250);
      });
    }

    if (retryBtn) {
      retryBtn.addEventListener('click', () => loadProjects());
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

    async function loadSingleProjectDetailIfRequested() {
      if (!detailContainer) return;
      const urlParams = new URLSearchParams(window.location.search);
      const requestedSlug = urlParams.get('slug');
      const requestedId = urlParams.get('id');

      if (!requestedSlug && !requestedId) {
        detailContainer.classList.add('hidden');
        return;
      }

      const path = requestedSlug
        ? `/api/v1/projects/slug/${encodeURIComponent(requestedSlug)}`
        : `/api/v1/projects/${encodeURIComponent(requestedId)}`;

      try {
        const detail = await fetchJson(path);
        if (!detail || !detail.id) return;

        let relatedOutputsMarkup = '';
        try {
          const outputsResp = await fetchJson(`/api/v1/projects/${encodeURIComponent(detail.id)}/outputs`, {
            page: 1,
            limit: 10,
          });
          const relatedItems = Array.isArray(outputsResp && outputsResp.items) ? outputsResp.items : [];
          if (relatedItems.length > 0) {
            const rows = relatedItems
              .map((out) => {
                const outHref = out.slug
                  ? `outputs.html?slug=${encodeURIComponent(out.slug)}`
                  : `outputs.html?id=${encodeURIComponent(out.id)}`;
                return `<li class="flex items-center justify-between gap-3 py-1.5 border-b border-[#e5e7eb]/70 dark:border-[#1e2027] last:border-b-0">
                  <a href="${outHref}" class="text-xs font-medium text-[#090a0f] dark:text-white hover:text-blue-600 dark:hover:text-blue-400 hover:underline">${escapeHtml(out.title || 'Untitled Output')}</a>
                  <span class="text-[10px] font-mono text-[#6b7280] dark:text-[#808695] flex-shrink-0">${escapeHtml(out.type || '')} · ${escapeHtml(out.status || '')}</span>
                </li>`;
              })
              .join('');
            relatedOutputsMarkup = `
              <div class="mt-4 pt-4 border-t border-blue-200/70 dark:border-blue-900/40">
                <div class="text-[11px] font-mono uppercase text-[#6b7280] dark:text-[#808695] mb-2">
                  Associated Outputs (${relatedItems.length})
                </div>
                <ul>${rows}</ul>
              </div>
            `;
          }
        } catch (_ignore) {
          // Project detail remains visible even if secondary outputs lookup fails
        }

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
            ${relatedOutputsMarkup}
          </div>
        `;
        detailContainer.classList.remove('hidden');
      } catch (err) {
        detailContainer.innerHTML = `
          <div class="mb-8 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs font-mono text-amber-800 dark:text-amber-300 flex items-center justify-between gap-4">
            <span>${escapeHtml((err && err.message) || 'Requested research project could not be found.')}</span>
            <a href="projects.html" class="underline flex-shrink-0">View all projects</a>
          </div>
        `;
        detailContainer.classList.remove('hidden');
      }
    }

    loadSingleProjectDetailIfRequested();
    loadProjects();
  });
})();
