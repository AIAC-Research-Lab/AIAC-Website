
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('student-application-form');
    const status = document.getElementById('application-status');

    if (!form || !status) return;

    let isSubmitting = false;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      if (isSubmitting || !form.reportValidity()) return;

      const data = new FormData(form);
      const field = (name) => String(data.get(name) || '').trim();

      const application = {
        full_name: field('fullName'),
        usn: field('usn').toUpperCase(),
        college_email: field('collegeEmail').toLowerCase(),
        phone: field('phone'),
        college: field('college'),
        program: field('program'),
        study_year: data.get('studyYear'),
        github_url: field('githubUrl'),
        research_interest: field('researchInterest'),
        experience: field('experience'),
        motivation: field('motivation'),
        weekly_hours: data.get('weeklyHours'),
        evaluation_acknowledged:
          form.elements.namedItem('evaluationAcknowledged').checked
      };

      const submitButton = form.querySelector('button[type="submit"]');
      const buttonLabel = submitButton.querySelector('span');
      isSubmitting = true;
      submitButton.disabled = true;
      form.setAttribute('aria-busy', 'true');
      if (buttonLabel) buttonLabel.textContent = 'SUBMITTING...';

      status.className =
        'mb-4 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-300';
      status.textContent = 'Submitting your application...';

      try {
        if (!window.aiacApi) {
          throw new Error('The AIAC API configuration is unavailable.');
        }

        const result = await window.aiacApi.fetchJson('/api/v1/applications/', null, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(application)
        });

        status.className =
          'mb-4 rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300';

        status.textContent =
          `Application submitted successfully! Reference: ${result.application_ref}`;

        form.reset();

      } catch (error) {
        status.className =
          'mb-4 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-800 dark:text-red-300';

        status.textContent = error.message || 'Application submission failed.';

      } finally {
        isSubmitting = false;
        form.removeAttribute('aria-busy');
        submitButton.disabled = false;
        if (buttonLabel) buttonLabel.textContent = 'SAVE APPLICATION';
      }
    });
  });
})();
