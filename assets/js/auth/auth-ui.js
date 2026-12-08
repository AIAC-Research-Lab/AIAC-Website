/**
 * ============================================================================
 * AIAC Research Centre - Authentication Interface Controller
 * Phase 3 Member 2 Module: Form Validation, Password Strength & Feedback
 * ============================================================================
 * 
 * PURPOSE:
 * Provides client-side validation and interactive controls for the AIAC
 * Login and Registration interfaces:
 * - Real-time password visibility toggling (Show/Hide)
 * - Live Argon2-compliant password strength estimation
 * - Real-time password confirmation match indicator
 * - Email format and required field validation
 * - Accessible error messages and loading button states
 * - Demonstration submission feedback (pre-backend mode)
 * - Future FastAPI API request hook preparation
 * 
 * IMPORTANT:
 * - In accordance with Phase 3 specifications, this module does NOT store
 *   passwords or authentication tokens.
 * - Does NOT fake an authenticated session in localStorage.
 * ============================================================================
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    initPasswordVisibilityToggles();
    initLoginForm();
    initRegisterForm();
    initForgotPassword();
  });

  /** Forgot password: placeholder only, no request is made. */
  function initForgotPassword() {
    var link = document.querySelector('[data-forgot-password]');
    var alertBox = document.getElementById('auth-alert');
    if (!link) return;
    link.addEventListener('click', function (e) {
      e.preventDefault();
      showAlert(alertBox, 'info', 'Password reset is not available yet. This feature will be enabled once the authentication backend is connected.');
    });
  }

  /**
   * 1. Universal Password Visibility Toggles
   * Works for any button with data-toggle-target="<input-id>"
   */
  function initPasswordVisibilityToggles() {
    var toggleButtons = document.querySelectorAll('[data-toggle-target]');

    toggleButtons.forEach(function (button) {
      button.addEventListener('click', function (e) {
        e.preventDefault();
        var targetId = button.getAttribute('data-toggle-target');
        var input = document.getElementById(targetId);
        if (!input) return;

        var isPassword = input.type === 'password';
        input.type = isPassword ? 'text' : 'password';

        // Toggle SVG icon visibility inside button
        var iconEye = button.querySelector('.icon-eye');
        var iconEyeOff = button.querySelector('.icon-eye-off');

        if (iconEye && iconEyeOff) {
          if (isPassword) {
            iconEye.classList.add('hidden');
            iconEyeOff.classList.remove('hidden');
            button.setAttribute('aria-label', 'Hide password');
            button.setAttribute('title', 'Hide password');
          } else {
            iconEye.classList.remove('hidden');
            iconEyeOff.classList.add('hidden');
            button.setAttribute('aria-label', 'Show password');
            button.setAttribute('title', 'Show password');
          }
        }
      });
    });
  }

  /**
   * 2. Login Form Validation & Demonstration Submission
   */
  function initLoginForm() {
    var form = document.getElementById('login-form');
    if (!form) return;

    var emailInput = document.getElementById('login-email');
    var passwordInput = document.getElementById('login-password');
    var submitBtn = document.getElementById('login-submit-btn');
    var alertBox = document.getElementById('auth-alert');

    // Real-time error dismissal on input
    if (emailInput) {
      emailInput.addEventListener('input', function () {
        hideFieldError('login-email');
      });
    }

    if (passwordInput) {
      passwordInput.addEventListener('input', function () {
        hideFieldError('login-password');
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      hideAlert(alertBox);

      var email = emailInput ? emailInput.value.trim() : '';
      var password = passwordInput ? passwordInput.value : '';
      var isValid = true;

      // Email validation
      if (!email) {
        showFieldError('login-email', 'Institutional email address is required.');
        isValid = false;
      } else if (!isValidEmail(email)) {
        showFieldError('login-email', 'Please enter a valid email address (e.g. you@bmsit.in).');
        isValid = false;
      }

      // Password validation
      if (!password) {
        showFieldError('login-password', 'Password is required.');
        isValid = false;
      }

      if (!isValid) return;

      // Set loading state on submit button
      setButtonLoading(submitBtn, true, 'Authenticating...');

      // Demonstration delay simulating network roundtrip
      setTimeout(function () {
        setButtonLoading(submitBtn, false, 'Sign In →');

        // Demonstration Notice (Zero real auth or localStorage session created)
        showAlert(
          alertBox,
          'info',
          'Client-side credentials validated. Demonstration Mode: In Phase 3, credentials are not submitted to a live server. Once Member 1 completes the FastAPI backend, this form will connect directly to POST /api/v1/auth/login.'
        );
      }, 700);
    });
  }

  /**
   * 3. Registration Form Validation, Strength Meter & Confirmation
   */
  function initRegisterForm() {
    var form = document.getElementById('register-form');
    if (!form) return;

    var nameInput = document.getElementById('reg-name');
    var emailInput = document.getElementById('reg-email');
    var categorySelect = document.getElementById('reg-category');
    var passwordInput = document.getElementById('reg-password');
    var confirmPasswordInput = document.getElementById('reg-confirm-password');
    var termsCheckbox = document.getElementById('reg-terms');
    var submitBtn = document.getElementById('register-submit-btn');
    var alertBox = document.getElementById('reg-alert');

    // Live password strength indicator
    if (passwordInput) {
      passwordInput.addEventListener('input', function () {
        hideFieldError('reg-password');
        updatePasswordStrength(passwordInput.value);
        checkPasswordMatch(passwordInput.value, confirmPasswordInput ? confirmPasswordInput.value : '');
      });
    }

    // Live confirm password matcher
    if (confirmPasswordInput) {
      confirmPasswordInput.addEventListener('input', function () {
        hideFieldError('reg-confirm-password');
        checkPasswordMatch(passwordInput ? passwordInput.value : '', confirmPasswordInput.value);
      });
    }

    // Real-time error dismissal
    if (nameInput) {
      nameInput.addEventListener('input', function () { hideFieldError('reg-name'); });
    }
    if (emailInput) {
      emailInput.addEventListener('input', function () { hideFieldError('reg-email'); });
    }
    if (categorySelect) {
      categorySelect.addEventListener('change', function () { hideFieldError('reg-category'); });
    }
    if (termsCheckbox) {
      termsCheckbox.addEventListener('change', function () { hideFieldError('reg-terms'); });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      hideAlert(alertBox);

      var name = nameInput ? nameInput.value.trim() : '';
      var email = emailInput ? emailInput.value.trim() : '';
      var category = categorySelect ? categorySelect.value : '';
      var password = passwordInput ? passwordInput.value : '';
      var confirmPassword = confirmPasswordInput ? confirmPasswordInput.value : '';
      var termsAccepted = termsCheckbox ? termsCheckbox.checked : false;

      var isValid = true;

      // Name validation
      if (!name) {
        showFieldError('reg-name', 'Full name is required.');
        isValid = false;
      } else if (name.length < 3) {
        showFieldError('reg-name', 'Full name must be at least 3 characters.');
        isValid = false;
      }

      // Email validation
      if (!email) {
        showFieldError('reg-email', 'Institutional email is required.');
        isValid = false;
      } else if (!isValidEmail(email)) {
        showFieldError('reg-email', 'Please enter a valid email address (e.g. you@bmsit.in).');
        isValid = false;
      }

      // Account Category validation (Strictly restricted to non-privileged roles)
      if (!category) {
        showFieldError('reg-category', 'Please select an applicant category.');
        isValid = false;
      } else if (category !== 'student_applicant' && category !== 'research_applicant') {
        showFieldError('reg-category', 'Invalid account category. Privileged roles cannot be self-selected.');
        isValid = false;
      }

      // Password validation
      if (!password) {
        showFieldError('reg-password', 'Password is required.');
        isValid = false;
      } else if (password.length < 8) {
        showFieldError('reg-password', 'Password must be at least 8 characters long.');
        isValid = false;
      }

      // Confirm Password matching
      if (!confirmPassword) {
        showFieldError('reg-confirm-password', 'Please confirm your password.');
        isValid = false;
      } else if (password !== confirmPassword) {
        showFieldError('reg-confirm-password', 'Passwords do not match.');
        isValid = false;
      }

      // Terms acknowledgment
      if (!termsAccepted) {
        showFieldError('reg-terms', 'You must accept the institutional terms and research ethics declaration.');
        isValid = false;
      }

      if (!isValid) return;

      // Set button to loading state
      setButtonLoading(submitBtn, true, 'Submitting Registration...');

      // Simulated network latency
      setTimeout(function () {
        setButtonLoading(submitBtn, false, 'Create Account →');

        // Demonstration Success Notice (Zero real persistence)
        showAlert(
          alertBox,
          'success',
          'Registration form passed all client-side validation rules. Demonstration Mode: Account creation is ready for Member 1\'s FastAPI + Supabase integration (POST /api/v1/auth/register). No credentials have been persisted.'
        );

        // Reset password fields for security
        if (passwordInput) passwordInput.value = '';
        if (confirmPasswordInput) confirmPasswordInput.value = '';
        updatePasswordStrength('');
        var matchIndicator = document.getElementById('reg-match-indicator');
        if (matchIndicator) matchIndicator.textContent = '';
      }, 750);
    });
  }

  /**
   * 4. Live Password Strength Calculator (Argon2 Policy Ready)
   */
  function updatePasswordStrength(password) {
    var bars = document.querySelectorAll('.password-strength-bar');
    var label = document.getElementById('reg-strength-label');
    if (!bars.length) return;

    // Reset all bars
    bars.forEach(function (bar) {
      bar.className = 'password-strength-bar';
    });

    if (!password) {
      if (label) label.textContent = 'None';
      return;
    }

    var score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;

    // Map score (1-5) to 4 visual bars
    var level = 'weak';
    var text = 'Weak';
    var activeBars = 1;

    if (score <= 1) {
      level = 'weak';
      text = 'Weak (Needs 8+ chars & numbers)';
      activeBars = 1;
    } else if (score === 2) {
      level = 'fair';
      text = 'Fair';
      activeBars = 2;
    } else if (score === 3 || score === 4) {
      level = 'good';
      text = 'Good';
      activeBars = 3;
    } else {
      level = 'strong';
      text = 'Strong';
      activeBars = 4;
    }

    for (var i = 0; i < activeBars; i++) {
      if (bars[i]) {
        bars[i].classList.add(level);
      }
    }

    if (label) {
      label.textContent = text;
      label.className = 'text-[11px] font-mono font-medium ' + getStrengthTextColor(level);
    }
  }

  function getStrengthTextColor(level) {
    switch (level) {
      case 'weak': return 'text-red-500';
      case 'fair': return 'text-amber-500';
      case 'good': return 'text-blue-500';
      case 'strong': return 'text-emerald-500';
      default: return 'text-slate-500';
    }
  }

  /**
   * 5. Password Confirmation Matching Indicator
   */
  function checkPasswordMatch(password, confirmPassword) {
    var indicator = document.getElementById('reg-match-indicator');
    if (!indicator) return;

    if (!confirmPassword) {
      indicator.textContent = '';
      return;
    }

    if (password === confirmPassword) {
      indicator.className = 'text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-medium';
      indicator.textContent = '✓ Passwords match';
    } else {
      indicator.className = 'text-[11px] font-mono text-red-500 font-medium';
      indicator.textContent = '✗ Passwords do not match';
    }
  }

  /**
   * 6. Helper Utilities
   */
  function isValidEmail(email) {
    var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  function showFieldError(fieldId, message) {
    var errorSpan = document.getElementById(fieldId + '-error');
    var inputField = document.getElementById(fieldId);

    if (errorSpan) {
      errorSpan.textContent = message;
      errorSpan.classList.remove('hidden');
    }

    if (inputField) {
      inputField.classList.add('border-red-500', 'focus:ring-red-500');
    }
  }

  function hideFieldError(fieldId) {
    var errorSpan = document.getElementById(fieldId + '-error');
    var inputField = document.getElementById(fieldId);

    if (errorSpan) {
      errorSpan.textContent = '';
      errorSpan.classList.add('hidden');
    }

    if (inputField) {
      inputField.classList.remove('border-red-500', 'focus:ring-red-500');
    }
  }

  function showAlert(alertBox, type, message) {
    if (!alertBox) return;

    var colorClasses = {
      info: 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60',
      success: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60',
      error: 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-900/60'
    };

    alertBox.className = 'mb-5 p-3.5 rounded-lg text-xs leading-relaxed ' + (colorClasses[type] || colorClasses.info);
    alertBox.textContent = message;
    alertBox.classList.remove('hidden');
  }

  function hideAlert(alertBox) {
    if (!alertBox) return;
    alertBox.className = 'hidden';
    alertBox.textContent = '';
  }

  function setButtonLoading(button, isLoading, text) {
    if (!button) return;

    if (isLoading) {
      button.disabled = true;
      button.classList.add('opacity-75', 'cursor-not-allowed');
      button.innerHTML = '<span class="admin-spinner w-3.5 h-3.5 mr-2"></span><span>' + text + '</span>';
    } else {
      button.disabled = false;
      button.classList.remove('opacity-75', 'cursor-not-allowed');
      button.innerHTML = '<span>' + text + '</span>';
    }
  }

  /**
   * 7. Future FastAPI Integration Hooks (Ready for Member 1's Backend)
   * These asynchronous functions will be called once Member 1 provides the live API.
   */
  window.AIAC_AUTH_SERVICE = {
    /**
     * Future FastAPI login caller
     * @param {string} email
     * @param {string} password
     */
    login: async function (email, password) {
      console.info('[AIAC Auth Service Hook] Login ready for FastAPI POST /api/v1/auth/login');
      // Placeholder for:
      // return await fetch(AIAC_ADMIN_CONFIG.buildUrl(AIAC_ADMIN_CONFIG.ENDPOINTS.AUTH.LOGIN), {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({ email: email, password: password })
      // });
    },

    /**
     * Future FastAPI registration caller
     * @param {Object} userData
     */
    register: async function (userData) {
      console.info('[AIAC Auth Service Hook] Register ready for FastAPI POST /api/v1/auth/register');
      // Placeholder for:
      // return await fetch(AIAC_ADMIN_CONFIG.buildUrl(AIAC_ADMIN_CONFIG.ENDPOINTS.AUTH.REGISTER), {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify(userData)
      // });
    }
  };
})();

