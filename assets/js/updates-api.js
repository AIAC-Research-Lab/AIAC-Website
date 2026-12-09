/**
 * Renders published updates from the AIAC backend while preserving the
 * existing category filters and timeline presentation.
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const api = window.aiacApi;
    const container = document.getElementById('updates-list');
    const loading = document.getElementById('updates-loading');
    const errorPanel = document.getElementById('updates-error');
    const errorMessage = document.getElementById('updates-error-message');
    const retryButton = document.getElementById('updates-retry');
    const emptyPanel = document.getElementById('updates-empty');
    const countDisplay = document.getElementById('update-count-display');
    const filterButtons = document.querySelectorAll('.up-filter-btn');
    const discussionLink = document.getElementById('discussion-link');

    if (!container) return;

    if (discussionLink) {
      discussionLink.addEventListener('click', (event) => {
        event.preventDefault();
        window.open(
          discussionLink.href,
          'aiac-discussion',
          'popup,width=480,height=720,resizable=yes,scrollbars=yes'
        );
      });
    }

    let updates = [];
    let currentCategory = 'All';
    let isLoading = false;

    function renderUpdates() {
      const visibleUpdates = updates.filter(
        (item) => currentCategory === 'All' || item.category === currentCategory
      );

      if (countDisplay) {
        countDisplay.textContent =
          `Showing ${visibleUpdates.length} update${visibleUpdates.length === 1 ? '' : 's'}`;
      }

      if (visibleUpdates.length === 0) {
        container.innerHTML = '';
        if (emptyPanel) {
          emptyPanel.textContent = updates.length
            ? 'No updates match the selected category.'
            : 'No published updates are available yet.';
          emptyPanel.classList.remove('hidden');
        }
        return;
      }

      if (emptyPanel) emptyPanel.classList.add('hidden');

      container.innerHTML = visibleUpdates.map((item, index) => {
        const date = api.escapeHtml(item.display_date || item.published_date || 'Date TBD');
        const category = api.escapeHtml(item.category || 'Update');
        const title = api.escapeHtml(item.title || 'Untitled update');
        const description = api.escapeHtml(item.description || '');
        const podSlug = item.pod && item.pod.slug
          ? encodeURIComponent(item.pod.slug)
          : '';
        const podLabel = item.pod && (item.pod.badge || item.pod.name)
          ? api.escapeHtml(item.pod.badge || item.pod.name)
          : '';
        const podMarkup = podSlug
          ? `<span class="text-[#d1d5db] dark:text-[#2c303c]">•</span>
             <a href="pod.html?id=${podSlug}" class="inline-flex items-center gap-1 text-[11px] font-mono text-purple-600 dark:text-purple-400 hover:underline font-semibold px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/50">${podLabel} ↗</a>`
          : '';
        const podAction = podSlug
          ? `<a href="pod.html?id=${podSlug}" class="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium"><span>Inspect Pod Cadre</span><span>→</span></a>`
          : '<span class="text-[11px] text-[#9ca3af] dark:text-[#555b68]">Institutional Log</span>';

        return `
          <div class="relative group">
            <div class="absolute -left-[31px] sm:-left-[39px] top-6 w-3 h-3 rounded-full bg-blue-600 dark:bg-blue-400 ring-4 ring-blue-500/20 dark:ring-blue-400/20 transition group-hover:scale-125 group-hover:ring-blue-500/40"></div>
            <div class="spotlight-card pod-editorial-card p-6 rounded-xl bg-white dark:bg-[#111216] border border-[#e5e7eb] dark:border-[#1e2027] transition hover:border-[#cbd5e1] dark:hover:border-[#2e3444] shadow-sm hover:shadow-md">
              <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span class="text-[#64748b] dark:text-[#94a3b8] font-medium">${date}</span>
                  <span class="text-[#d1d5db] dark:text-[#2c303c]">•</span>
                  <span class="px-2 py-0.5 rounded text-[10px] uppercase font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/50">${category}</span>
                  ${podMarkup}
                </div>
                <div class="text-[10px] font-mono text-[#9ca3af] dark:text-[#555b68]">LOG #${String(index + 1).padStart(2, '0')}</div>
              </div>
              <h2 class="text-base sm:text-lg font-semibold text-[#090a0f] dark:text-white leading-snug mb-2">${title}</h2>
              <p class="text-xs sm:text-sm text-[#4b5563] dark:text-[#9ca3af] leading-relaxed mb-4">${description}</p>
              <div class="flex items-center justify-between pt-3 border-t border-[#f1f5f9] dark:border-[#1a1d24] text-xs font-mono text-[#64748b] dark:text-[#94a3b8]">
                <div class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span><span class="text-[11px]">${api.escapeHtml(item.tag || 'Update')}</span></div>
                ${podAction}
              </div>
            </div>
          </div>
        `;
      }).join('');

      if (window.initSpotlightEffect) window.initSpotlightEffect();
    }

    async function loadUpdates() {
      if (isLoading) return;
      isLoading = true;
      if (loading) loading.classList.remove('hidden');
      if (errorPanel) errorPanel.classList.add('hidden');
      if (emptyPanel) emptyPanel.classList.add('hidden');
      if (container) container.innerHTML = '';

      try {
        if (!api) throw new Error('The AIAC API configuration is unavailable.');
        const data = await api.fetchJson('/api/v1/updates', { limit: 100 });
        if (!data || !Array.isArray(data.items)) {
          throw new Error('Received an unexpected updates response from the API.');
        }
        updates = data.items;
        renderUpdates();
      } catch (error) {
        if (container) container.innerHTML = '';
        if (errorMessage) {
          errorMessage.textContent = error.message || 'Unable to load updates.';
        }
        if (errorPanel) errorPanel.classList.remove('hidden');
        if (countDisplay) countDisplay.textContent = 'Updates unavailable';
      } finally {
        isLoading = false;
        if (loading) loading.classList.add('hidden');
      }
    }

    filterButtons.forEach((button) => {
      button.addEventListener('click', () => {
        filterButtons.forEach((item) => {
          item.classList.remove(
            'bg-[#090a0f]',
            'text-white',
            'dark:bg-white',
            'dark:text-black',
            'font-semibold',
            'shadow-sm'
          );
          item.classList.add(
            'bg-white',
            'dark:bg-[#111216]',
            'text-[#4b5563]',
            'dark:text-[#9ca3af]'
          );
        });
        button.classList.add(
          'bg-[#090a0f]',
          'text-white',
          'dark:bg-white',
          'dark:text-black',
          'font-semibold',
          'shadow-sm'
        );
        button.classList.remove(
          'bg-white',
          'dark:bg-[#111216]',
          'text-[#4b5563]',
          'dark:text-[#9ca3af]'
        );
        currentCategory = button.getAttribute('data-cat') || 'All';
        renderUpdates();
      });
    });

    if (retryButton) retryButton.addEventListener('click', loadUpdates);
    loadUpdates();
  });
})();
