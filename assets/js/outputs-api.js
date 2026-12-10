/**
 * AIAC Research Centre - Outputs & Publications API Integration
 * Connects outputs.html to:
 *   - GET /api/v1/outputs
 *   - GET /api/v1/outputs/{output_id}
 *   - GET /api/v1/outputs/slug/{slug}
 *   - GET /api/v1/outputs/{output_id}/authors (on detail view if needed)
 *   - GET /api/v1/outputs/{output_id}/pdf (on PDF open)
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const api = window.aiacApi;
    if (!api) return;

    const { fetchJson, escapeHtml, sanitizeHttpUrl } = api;

    let currentCategory = 'All';
    let searchQuery = '';
    let currentPage = 1;
    const pageLimit = 12;
    let searchTimer = null;
    let activeRequestSeq = 0;
    let renderedItems = [];

    const container = document.getElementById('outputs-list');
    const detailContainer = document.getElementById('output-detail-panel');
    const loadingEl = document.getElementById('outputs-loading');
    const errorEl = document.getElementById('outputs-error');
    const errorMsgEl = document.getElementById('outputs-error-message');
    const retryBtn = document.getElementById('outputs-retry-btn');
    const emptyState = document.getElementById('empty-state');
    const emptyMsgEl = document.getElementById('outputs-empty-message');
    const filterBtns = document.querySelectorAll('.out-filter-btn');
    const searchInput = document.getElementById('outputs-search-input');
    const statPapersEl = document.getElementById('stat-papers-count');
    const statBenchmarksEl = document.getElementById('stat-benchmarks-count');
    const statTotalEl = document.getElementById('stat-total-outputs');
    const paginationEl = document.getElementById('outputs-pagination');
    const paginationInfoEl = document.getElementById('outputs-pagination-info');
    const prevBtn = document.getElementById('outputs-prev-page');
    const nextBtn = document.getElementById('outputs-next-page');

    if (!container) return;

    function notify(message, icon) {
      if (typeof window.showToast === 'function') {
        window.showToast(message, icon || 'ℹ️');
      }
    }

    function setLoading(isLoading) {
      if (loadingEl) loadingEl.classList.toggle('hidden', !isLoading);
      if (isLoading) {
        container.innerHTML = '';
        if (emptyState) emptyState.classList.add('hidden');
        if (errorEl) errorEl.classList.add('hidden');
        if (paginationEl) paginationEl.classList.add('hidden');
      }
    }

    
function showError(message) {
  container.innerHTML = '';

  if (loadingEl) loadingEl.classList.add('hidden');
  if (errorEl) errorEl.classList.add('hidden');
  if (paginationEl) paginationEl.classList.add('hidden');

  if (emptyMsgEl) {
    emptyMsgEl.textContent =
      'Research outputs have not been published yet. Please check back soon for publications, papers, and benchmark reports.';
  }

  if (emptyState) emptyState.classList.remove('hidden');

  if (statTotalEl) statTotalEl.textContent = '0';
  if (statPapersEl) statPapersEl.textContent = '0';
  if (statBenchmarksEl) statBenchmarksEl.textContent = '0';
}

    function formatAuthorsMarkup(item) {
      const authors = Array.isArray(item.authors) ? [...item.authors] : [];
      if (authors.length > 0) {
        authors.sort((a, b) => (Number(a.author_order) || 0) - (Number(b.author_order) || 0));
        return authors
          .map((author) => {
            const name = escapeHtml(author.name || 'Researcher');
            const github = sanitizeHttpUrl(author.github_url);
            const meta = author.affiliation ? ` title="${escapeHtml(author.affiliation)}"` : '';
            if (github) {
              return `<a href="${escapeHtml(github)}" target="_blank" rel="noopener noreferrer" class="hover:text-blue-600 dark:hover:text-blue-400 hover:underline"${meta}>${name}</a>`;
            }
            return `<span${meta}>${name}</span>`;
          })
          .join(', ');
      }
      if (item.authors_display && String(item.authors_display).trim()) {
        return escapeHtml(item.authors_display);
      }
      return '<span class="italic text-[#9ca3af]">Authors unavailable</span>';
    }

    function renderOutputCard(item, index) {
      const codeUrl = sanitizeHttpUrl((item.links && item.links.code) || item.code_url);
      const demoUrl = sanitizeHttpUrl((item.links && item.links.demo) || item.demo_url);
      const hasPdf =
        item.status === 'published' &&
        Boolean(sanitizeHttpUrl((item.links && item.links.pdf) || item.pdf_url));

      const dateParts = [escapeHtml(item.display_date || 'Date TBD')];
      if (item.published_date) {
        dateParts.push(`(${escapeHtml(item.published_date)})`);
      }

      const projectBadge = item.project && item.project.title
        ? (item.project.slug
            ? `<div class="text-[11px] font-mono text-[#6b7280] dark:text-[#808695]">Project: <a href="projects.html?slug=${encodeURIComponent(item.project.slug)}" class="text-[#090a0f] dark:text-white hover:text-blue-600 dark:hover:text-blue-400 hover:underline">${escapeHtml(item.project.title)}</a></div>`
            : `<div class="text-[11px] font-mono text-[#6b7280] dark:text-[#808695]">Project: <span class="text-[#090a0f] dark:text-white">${escapeHtml(item.project.title)}</span></div>`)
        : '';

      const actionLinks = [];
      if (hasPdf) {
        actionLinks.push(`
          <button type="button" data-pdf-output-id="${escapeHtml(item.id)}" class="pdf-access-btn inline-flex items-center gap-1.5 text-xs font-mono text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-md transition shadow-sm">
            <span>PDF</span>
            <span>↗</span>
          </button>
        `);
      } else {
        actionLinks.push(`
          <span class="text-[11px] font-mono text-[#9ca3af] dark:text-[#555b68] border border-[#e5e7eb] dark:border-[#1e2027] px-2.5 py-1 rounded bg-[#f9fafb] dark:bg-[#111216]">
            PDF Unavailable
          </span>
        `);
      }

      if (codeUrl) {
        actionLinks.push(`
          <a href="${escapeHtml(codeUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-xs font-mono text-[#090a0f] dark:text-white border border-[#d1d5db] dark:border-[#262626] hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 px-3 py-1.5 rounded-md transition shadow-sm">
            <span>Repository</span>
            <span class="text-blue-600 dark:text-blue-400">↗</span>
          </a>
        `);
      }

      if (demoUrl) {
        actionLinks.push(`
          <a href="${escapeHtml(demoUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-xs font-mono text-[#090a0f] dark:text-white border border-[#d1d5db] dark:border-[#262626] hover:border-purple-500 hover:text-purple-600 dark:hover:text-purple-400 px-3 py-1.5 rounded-md transition shadow-sm">
            <span>Demo</span>
            <span class="text-purple-600 dark:text-purple-400">↗</span>
          </a>
        `);
      }

      if (!hasPdf && !codeUrl && !demoUrl) {
        const noLinksLabel = item.status === 'published' ? 'No External Links' : 'Archived / Draft';
        actionLinks.push(`
          <span class="text-[11px] font-mono text-[#9ca3af] dark:text-[#555b68] border border-[#e5e7eb] dark:border-[#1e2027] px-2.5 py-1 rounded bg-[#f9fafb] dark:bg-[#111216]">
            ${noLinksLabel}
          </span>
        `);
      }

      return `
        <article class="spotlight-card pod-editorial-card p-6 rounded-xl bg-white dark:bg-[#111216] border border-[#e5e7eb] dark:border-[#1e2027] mb-4 flex flex-col md:flex-row md:items-start justify-between gap-6 group hover:shadow-md transition">
          <div class="space-y-2 max-w-3xl">
            <div class="flex flex-wrap items-center gap-2.5 text-xs font-mono">
              <span class="text-blue-600 dark:text-blue-400 font-semibold uppercase">${escapeHtml(item.type || 'Output')}</span>
              <span class="text-[#d1d5db] dark:text-[#2c303c]">•</span>
              <span class="text-[#9ca3af] dark:text-[#555b68]">${dateParts.join(' ')}</span>
              <span class="text-[#d1d5db] dark:text-[#2c303c]">•</span>
              <span class="text-[#6b7280] dark:text-[#808695]">${escapeHtml(item.status || 'In Progress')}</span>
            </div>

            <h2 class="text-base font-medium text-[#090a0f] dark:text-white leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition">
              ${item.slug || item.id
                ? `<a href="outputs.html?${item.slug ? `slug=${encodeURIComponent(item.slug)}` : `id=${encodeURIComponent(item.id)}`}" class="hover:text-blue-600 dark:hover:text-blue-400 transition">${escapeHtml(item.title || 'Untitled Research Output')}</a>`
                : escapeHtml(item.title || 'Untitled Research Output')}
            </h2>

            <div class="text-xs font-mono text-[#6b7280] dark:text-[#808695]">
              Authors: ${formatAuthorsMarkup(item)}
            </div>

            ${projectBadge}

            <p class="text-xs text-[#4b5563] dark:text-[#9ca3af] leading-relaxed pt-1">
              ${escapeHtml(item.summary || 'Summary pending.')}
            </p>
          </div>

          <div class="flex flex-row flex-wrap md:flex-col items-center md:items-end gap-2 flex-shrink-0 pt-1">
            ${actionLinks.join('')}
            <button type="button" data-copy-bibtex-idx="${index}" class="copy-bibtex-btn inline-flex items-center gap-1.5 text-[11px] font-mono text-[#6b7280] dark:text-[#808695] hover:text-[#090a0f] dark:hover:text-white px-2.5 py-1 rounded border border-[#e5e7eb] dark:border-[#1e2027] bg-white dark:bg-[#111216] transition" title="Copy Citation">
              <span>Copy BibTeX</span>
            </button>
          </div>
        </article>
      `;
    }

    async function openOutputPdf(outputId, triggerBtn) {
      if (!outputId) return;
      const labelSpan = triggerBtn ? triggerBtn.querySelector('span') : null;
      const prevLabel = labelSpan ? labelSpan.textContent : '';
      if (triggerBtn) triggerBtn.disabled = true;
      if (labelSpan) labelSpan.textContent = 'Opening...';

      try {
        const result = await fetchJson(`/api/v1/outputs/${encodeURIComponent(outputId)}/pdf`);
        const resolvedUrl = sanitizeHttpUrl(result && result.pdf_url);
        if (!resolvedUrl) {
          throw new Error('No valid PDF document URL is available for this output.');
        }
        window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
      } catch (err) {
        let message = (err && err.message) || 'Unable to retrieve the PDF document.';
        if (err && err.status === 404) {
          message = 'No PDF document is currently available for this output.';
        } else if (err && err.status === 403) {
          message = 'PDF access is restricted to published research outputs.';
        }
        notify(message, '⚠️');
      } finally {
        if (triggerBtn) triggerBtn.disabled = false;
        if (labelSpan) labelSpan.textContent = prevLabel || 'PDF';
      }
    }

    async function copyBibtex(item) {
      if (!item) return;
      const authorsText =
        Array.isArray(item.authors) && item.authors.length > 0
          ? [...item.authors]
              .sort((a, b) => (Number(a.author_order) || 0) - (Number(b.author_order) || 0))
              .map((a) => a.name)
              .join(' and ')
          : item.authors_display || 'AIAC Research Centre';

      const yearMatch = String(item.published_date || item.display_date || '').match(/\b(20\d{2})\b/);
      const year = yearMatch ? yearMatch[1] : '2026';
      const citeKey = (item.slug || item.id || 'aiac-output').replace(/[^a-zA-Z0-9_-]/g, '');
      const bibtex = `@article{${citeKey},\n  title = {${item.title || 'Untitled'}},\n  author = {${authorsText}},\n  year = {${year}},\n  institution = {AIAC Research Centre}\n}`;

      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(bibtex);
          notify('Copied BibTeX citation to clipboard!', '✓');
        } else {
          notify('Clipboard access unavailable in this browser context.', '⚠️');
        }
      } catch (_err) {
        notify('Unable to copy citation to clipboard.', '⚠️');
      }
    }

    function bindCardActions(rootEl, itemsList) {
      rootEl.querySelectorAll('.pdf-access-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          openOutputPdf(btn.getAttribute('data-pdf-output-id'), btn);
        });
      });

      rootEl.querySelectorAll('.copy-bibtex-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-copy-bibtex-idx'));
          copyBibtex(itemsList[idx]);
        });
      });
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
        paginationInfoEl.textContent = `Page ${page} of ${totalPages} (${total} outputs)`;
      }
      if (prevBtn) prevBtn.disabled = page <= 1;
      if (nextBtn) nextBtn.disabled = page >= totalPages;
    }

    async function loadSingleOutputDetailIfRequested() {
      if (!detailContainer) return;
      const urlParams = new URLSearchParams(window.location.search);
      const requestedSlug = urlParams.get('slug');
      const requestedId = urlParams.get('id');

      if (!requestedSlug && !requestedId) {
        detailContainer.classList.add('hidden');
        return;
      }

      const path = requestedSlug
        ? `/api/v1/outputs/slug/${encodeURIComponent(requestedSlug)}`
        : `/api/v1/outputs/${encodeURIComponent(requestedId)}`;

      try {
        const detail = await fetchJson(path);
        if (!detail || !detail.id) return;

        // If authors were not embedded, retrieve ordered authors via GET /outputs/{id}/authors
        if (!Array.isArray(detail.authors) || detail.authors.length === 0) {
          try {
            const authResp = await fetchJson(`/api/v1/outputs/${encodeURIComponent(detail.id)}/authors`);
            if (authResp && Array.isArray(authResp.authors)) {
              detail.authors = authResp.authors;
            }
          } catch (_ignore) {
            // Fall back to authors_display gracefully
          }
        }

        detailContainer.innerHTML = `
          <div class="mb-8 p-6 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50">
            <div class="flex items-center justify-between gap-4 mb-3">
              <span class="text-[11px] font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400 font-semibold">
                Selected Output Detail
              </span>
              <a href="outputs.html" class="text-xs font-mono text-[#6b7280] dark:text-[#9ca3af] hover:text-[#090a0f] dark:hover:text-white">
                Clear Selection ×
              </a>
            </div>
            ${renderOutputCard(detail, 0)}
          </div>
        `;
        detailContainer.classList.remove('hidden');
        bindCardActions(detailContainer, [detail]);
      } catch (err) {
        detailContainer.innerHTML = `
          <div class="mb-8 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs font-mono text-amber-800 dark:text-amber-300 flex items-center justify-between gap-4">
            <span>${escapeHtml((err && err.message) || 'Requested research output could not be found.')}</span>
            <a href="outputs.html" class="underline flex-shrink-0">View all outputs</a>
          </div>
        `;
        detailContainer.classList.remove('hidden');
      }
    }

    async function loadOutputs() {
      const requestSeq = ++activeRequestSeq;
      setLoading(true);

      const params = {
        page: currentPage,
        limit: pageLimit,
        sort_by: 'published_date',
        sort_order: 'desc',
      };

      if (currentCategory !== 'All') params.type = currentCategory;
      if (searchQuery.trim() !== '') params.search = searchQuery.trim();

      try {
        const data = await fetchJson('/api/v1/outputs', params);
        if (requestSeq !== activeRequestSeq) return;

        if (!Array.isArray(data.items) || !data.pagination || typeof data.pagination !== 'object') {
          throw new Error('Received an unexpected outputs payload format from the API.');
        }

        setLoading(false);
        renderedItems = data.items;
        const total = Number(data.pagination.total) || 0;

        if (statTotalEl) statTotalEl.textContent = String(total);
        if (statPapersEl) {
          const papersCount = renderedItems.filter(
            (o) => o.type === 'Publications' || o.type === 'Preprints'
          ).length;
          statPapersEl.textContent = String(papersCount);
        }
        if (statBenchmarksEl) {
          const benchmarkCount = renderedItems.filter(
            (o) => o.type === 'Benchmark Reports'
          ).length;
          statBenchmarksEl.textContent = String(benchmarkCount);
        }

        if (renderedItems.length === 0) {
          container.innerHTML = '';
          if (emptyMsgEl) {
            const hasFilters = currentCategory !== 'All' || searchQuery.trim() !== '';
            emptyMsgEl.textContent = hasFilters
              ? 'No research outputs match the selected category or search query.'
              : 'No published research outputs are currently listed. Published records will appear here when available.';
          }
          if (emptyState) emptyState.classList.remove('hidden');
          if (paginationEl) paginationEl.classList.add('hidden');
          return;
        }

        if (emptyState) emptyState.classList.add('hidden');
        container.innerHTML = renderedItems.map((item, idx) => renderOutputCard(item, idx)).join('');
        bindCardActions(container, renderedItems);
        updatePagination(data.pagination);
      } catch (err) {
        if (requestSeq !== activeRequestSeq) return;
        setLoading(false);
        showError(
          err && err.message
            ? err.message
            : 'Unable to load research outputs from the backend.'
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

        currentCategory = btn.getAttribute('data-cat') || 'All';
        currentPage = 1;
        loadOutputs();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value || '';
        currentPage = 1;
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(loadOutputs, 250);
      });
    }

    if (retryBtn) {
      retryBtn.addEventListener('click', () => loadOutputs());
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage -= 1;
          loadOutputs();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        currentPage += 1;
        loadOutputs();
      });
    }

    loadSingleOutputDetailIfRequested();
    loadOutputs();
  });
})();
