/* Provider-independent browser adapter. This is not a forms backend. */
(() => {
  'use strict';
  const config = window.clInquiryConfig;
  let endpoint = null;
  try {
    const url = new URL(config?.endpoint);
    if (config.enabled === true && config.verificationStatus === 'verified'
      && config.contract === 'inquiry-json-v1' && url.protocol === 'https:'
      && !url.username && !url.password && !url.search && !url.hash
      && config.allowedOrigin === url.origin) endpoint = url.href;
  } catch (_) { /* Missing or invalid configuration stays disabled. */ }
  const available = Boolean(endpoint && window.fetch && window.AbortController);
  const failure = reason => Object.assign(new Error('Inquiry submission failed'), { reason });
  const submit = async payload => {
    if (!available) throw failure('configuration');
    // Never forward arbitrary form fields, URL parameters, analytics IDs or secrets.
    const body = Object.fromEntries(['name', 'email', 'company', 'website', 'inquiry_category',
      'service', 'message', 'language', '_gotcha'].map(key => [key, String(payload[key] ?? '')]));
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(endpoint, { method: 'POST', body: JSON.stringify(body),
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        credentials: 'omit', referrerPolicy: 'origin', redirect: 'error', signal: controller.signal });
      if (!response.ok) throw failure(response.status === 429 ? 'rate_limit' : 'provider');
      if (!/^application\/json\b/i.test(response.headers.get('content-type') || '')) throw failure('unexpected_response');
      const text = await response.text();
      if (text.length > 16384) throw failure('unexpected_response');
      let result;
      try { result = JSON.parse(text); } catch (_) { throw failure('unexpected_response'); }
      if (result?.ok !== true) throw failure('unexpected_response');
      return Object.freeze({ ok: true });
    } catch (error) {
      if (error.reason) throw error;
      throw failure(error.name === 'AbortError' ? 'timeout' : 'network');
    } finally { clearTimeout(timer); }
  };
  window.clInquiryTransport = Object.freeze({ isConfigured: () => available, submit });
})();
