(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('contact-form');
    const status = document.getElementById('contact-status');

    if (!form || !status) return;

    let isSubmitting = false;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (isSubmitting || !form.reportValidity()) return;

      const data = new FormData(form);
      const contact = {
        name: String(data.get('name') || '').trim(),
        email: String(data.get('email') || '').trim().toLowerCase(),
        subject: String(data.get('subject') || '').trim(),
        message: String(data.get('message') || '').trim(),
        website: String(data.get('website') || '').trim(),
      };
      const submitButton = form.querySelector('button[type="submit"]');
      const buttonLabel = submitButton.querySelector('span');

      isSubmitting = true;
      submitButton.disabled = true;
      form.setAttribute('aria-busy', 'true');
      if (buttonLabel) buttonLabel.textContent = 'SENDING...';

      status.className =
        'mb-5 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-300';
      status.textContent = 'Sending your message...';

      try {
        if (!window.aiacApi) {
          throw new Error('The AIAC API configuration is unavailable.');
        }

        await window.aiacApi.fetchJson('/api/v1/contact', null, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(contact),
        });

        status.className =
          'mb-5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300';
        status.textContent = 'Thank you. Your message has been received.';
        form.reset();
      } catch (error) {
        status.className =
          'mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300';
        status.textContent = error.message || 'Unable to send your message.';
      } finally {
        isSubmitting = false;
        form.removeAttribute('aria-busy');
        submitButton.disabled = false;
        if (buttonLabel) buttonLabel.textContent = 'SEND MESSAGE';
      }
    });
  });
})();
