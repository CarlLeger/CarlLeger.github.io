/* Preparation only. Public identifiers belong here; never credentials.
 * Personal pilot: owner governance A-D applies. Activation requires a separate owner GO.
 * Existing contact methods are not modified by this optional component.
 */
(() => {
  'use strict';
  const config = Object.freeze({
    enabled: false,
    verificationStatus: 'verified',
    privacyNoticeApproved: false,
    analyticsApproved: false,
    pageOrigin: 'https://carlleger.github.io',
    apiOrigin: 'https://steaforms-staging.carlleger-dev.workers.dev',
    publicFormId: 'eda3c327-d8b1-4aee-bd6d-30536dd1f4cd',
    siteKey: '0x4AAAAAAG0qOWPUSPT9R-OE',
  });
  window.clSteaFormsConfig = config;
  // Tiny parser-ordered config: reserve the active component before first paint.
  // No SDK, API request, preconnect or form controller while inactive.
  if (!config.enabled || config.verificationStatus !== 'verified' || !config.privacyNoticeApproved)
    return;
  try {
    const api = new URL(config.apiOrigin);
    if (
      location.origin !== config.pageOrigin ||
      config.pageOrigin !== 'https://carlleger.github.io' ||
      api.origin !== config.apiOrigin ||
      api.protocol !== 'https:' ||
      !/^[A-Za-z0-9-]{1,80}$/.test(config.publicFormId || '') ||
      !/^[A-Za-z0-9_-]{10,100}$/.test(config.siteKey || '')
    )
      return;
  } catch (_) {
    return;
  }
  document.documentElement.classList.add('sf-enabled');
  const script = document.createElement('script');
  script.src = '/assets/js/steaforms.js';
  script.defer = true;
  document.head.append(script);
})();
