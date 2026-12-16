/* Public configuration only. No credentials. SteaForms is a separate project.
 * Keep disabled until the API, privacy notice, CORS and delivery are verified.
 * No production endpoint has been assigned or tested.
 */
window.clInquiryConfig = Object.freeze({
  enabled: false,
  provider: 'steaforms',
  endpoint: null,
  allowedOrigin: null,
  contract: 'inquiry-json-v1',
  verificationStatus: 'unverified'
});
