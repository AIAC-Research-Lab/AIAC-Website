/**
 * ============================================================================
 * AIAC Research Centre - Admin Portal API & Environment Configuration
 * Phase 1 Member 2 Module: Centralized API Configuration Provider
 * ============================================================================
 * 
 * PURPOSE:
 * Provides a single, centralized configuration object for the AIAC Admin Portal.
 * 
 * - In Phase 1, `USE_MOCK` is enabled by default so all frontend components
 *   read from `AIAC_MOCK_DATA` without waiting for the backend.
 * - When Member 1 completes the FastAPI backend and Supabase database, setting
 *   `USE_MOCK: false` will seamlessly redirect all service calls to the live
 *   FastAPI endpoints.
 * ============================================================================
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AIAC_ADMIN_CONFIG = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const configuredApiUrl =
    typeof window !== 'undefined' &&
    typeof window.AIAC_API_BASE_URL === 'string' &&
    window.AIAC_API_BASE_URL.trim()
      ? window.AIAC_API_BASE_URL.trim()
      : '';
  const isLocalHost =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const defaultApiHost =
    typeof window === 'undefined'
      ? ''
      : isLocalHost
        ? `${window.location.protocol}//${window.location.hostname}:8000`
        : window.location.origin;
  const apiHost = (configuredApiUrl || defaultApiHost)
    .replace(/\/api\/v1\/?$/, '')
    .replace(/\/+$/, '');

  const CONFIG = {
    // 1. Environment & Mode Flags
    ENVIRONMENT: 'development',
    USE_MOCK: true, // Set to false once Member 1's FastAPI server is running
    API_VERSION: 'v1',

    // 2. Server Connection Endpoints
    API_HOST: apiHost,
    API_BASE_PATH: '/api/v1',

    // Full computed base URL uses the configured backend or current origin.
    get API_BASE_URL() {
      return this.API_HOST + this.API_BASE_PATH;
    },

    // 3. Planned FastAPI Endpoints Mapping
    ENDPOINTS: {
      AUTH: {
        LOGIN: '/auth/login',
        REGISTER: '/auth/register',
        LOGOUT: '/auth/logout',
        ME: '/auth/me',
        REFRESH: '/auth/refresh'
      },
      USERS: {
        LIST: '/users',
        DETAIL: '/users/:id',
        UPDATE_ROLE: '/users/:id/role',
        UPDATE_STATUS: '/users/:id/status'
      },
      DASHBOARD: {
        METRICS: '/dashboard/metrics',
        ACTIVITY: '/dashboard/activity'
      },
      APPLICATIONS: {
        LIST: '/applications',
        DETAIL: '/applications/:id',
        UPDATE_STATUS: '/applications/:id/status'
      },
      PODS: {
        LIST: '/pods',
        UPDATE_MILESTONE: '/pods/:id/milestones'
      },
      PROJECTS: {
        LIST: '/projects',
        DETAIL: '/projects/:id'
      }
    },

    // 4. Session & Local Storage Namespace Keys (Mock Demonstration Keys)
    STORAGE_KEYS: {
      MOCK_SESSION: 'aiac_mock_admin_session',
      MOCK_ROLE: 'aiac_mock_active_role',
      ACCESS_TOKEN: 'aiac_jwt_access_token',
      REFRESH_TOKEN: 'aiac_jwt_refresh_token',
      SAVED_THEME: 'theme'
    },

    // 5. Helper Methods (Beginner-Friendly & Modular)

    /**
     * Checks if the admin portal is currently operating in mock data mode.
     * @returns {boolean}
     */
    isMockMode: function () {
      return Boolean(this.USE_MOCK);
    },

    /**
     * Toggles mock data mode on or off. Useful for live testing with backend.
     * @param {boolean} enableMock
     */
    setMockMode: function (enableMock) {
      this.USE_MOCK = Boolean(enableMock);
      console.info('[AIAC Config] Mock mode updated to:', this.USE_MOCK);
    },

    /**
     * Constructs a full absolute URL for a given API endpoint path.
     * @param {string} endpointPath Relative endpoint path (e.g. '/users')
     * @param {Object} [routeParams] Optional path parameters (e.g. { id: 'usr-001' })
     * @returns {string} Full URL string
     */
    buildUrl: function (endpointPath, routeParams) {
      let resolvedPath = endpointPath;

      if (routeParams && typeof routeParams === 'object') {
        Object.keys(routeParams).forEach(function (paramKey) {
          resolvedPath = resolvedPath.replace(':' + paramKey, encodeURIComponent(routeParams[paramKey]));
        });
      }

      return this.API_BASE_URL + resolvedPath;
    },

    /**
     * Generates standard request headers for future FastAPI requests.
     * In mock mode, returns basic mock headers.
     * @param {string} [tokenOverride]
     * @returns {Object} Headers object
     */
    getRequestHeaders: function (tokenOverride) {
      const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };

      if (!this.USE_MOCK) {
        const token = tokenOverride || window.localStorage.getItem(this.STORAGE_KEYS.ACCESS_TOKEN);
        if (token) {
          headers['Authorization'] = 'Bearer ' + token;
        }
      }

      return headers;
    }
  };

  // Export configuration
  return Object.freeze(CONFIG);
});

