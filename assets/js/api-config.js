/**
 * AIAC Research Centre - Shared Frontend API Configuration & Helpers
 *
 * Centralizes the backend API base URL, safe HTML escaping, URL sanitization,
 * and JSON fetch helpers. Never store private Supabase credentials here.
 */
(function () {
  'use strict';

  const metaOverride = document.querySelector('meta[name="aiac-api-base-url"]');
  const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const defaultBaseUrl =
    isLocalHost && window.location.port !== '8000'
      ? `${window.location.protocol}//${window.location.hostname}:8000`
      : window.location.origin;
  const configuredBaseUrl =
    (typeof window.AIAC_API_BASE_URL === 'string' && window.AIAC_API_BASE_URL.trim()) ||
    (metaOverride && metaOverride.getAttribute('content') && metaOverride.getAttribute('content').trim()) ||
    defaultBaseUrl;

  const API_BASE_URL = configuredBaseUrl.replace(/\/+$/, '');

  window.AIAC_CONFIG = Object.freeze({
    API_BASE_URL,
  });

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeHttpUrl(url) {
    if (typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (!trimmed) return null;
    if (!/^https?:\/\/[^\s]+$/i.test(trimmed)) return null;
    return trimmed;
  }

  function buildUrl(path, queryParams) {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${API_BASE_URL}${normalizedPath}`);
    if (queryParams && typeof queryParams === 'object') {
      Object.entries(queryParams).forEach(([key, val]) => {
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          url.searchParams.set(key, String(val).trim());
        }
      });
    }
    return url.toString();
  }

  async function fetchJson(path, queryParams, options) {
    const url = buildUrl(path, queryParams);
    let response;
    try {
      response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          ...(options && options.headers ? options.headers : {}),
        },
        ...options,
      });
    } catch (_networkErr) {
      const err = new Error(
        'Could not connect to the AIAC backend server. Please verify the backend is running.'
      );
      err.code = 'NETWORK_ERROR';
      throw err;
    }

    let data = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch (_parseErr) {
        const err = new Error('Received an invalid JSON response from the AIAC server.');
        err.code = 'INVALID_JSON';
        err.status = response.status;
        throw err;
      }
    }

    if (!response.ok) {
      let detail = 'Request failed.';
      if (data && data.detail) {
        detail = Array.isArray(data.detail)
          ? data.detail.map((item) => item.msg || String(item)).join(', ')
          : String(data.detail);
      } else if (response.status >= 500) {
        detail = 'The AIAC backend encountered a server or database configuration error.';
      }
      const err = new Error(detail);
      err.status = response.status;
      err.code = (data && data.error_code) || `HTTP_${response.status}`;
      throw err;
    }

    if (data === null || typeof data !== 'object') {
      const err = new Error('Unexpected empty or malformed response from the AIAC server.');
      err.code = 'INVALID_RESPONSE';
      err.status = response.status;
      throw err;
    }

    return data;
  }

  window.aiacApi = Object.freeze({
    baseUrl: API_BASE_URL,
    buildUrl,
    fetchJson,
    escapeHtml,
    sanitizeHttpUrl,
  });
})();
