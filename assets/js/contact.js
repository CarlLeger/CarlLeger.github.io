/* Optional inquiry UI. Disabled by default; email/LinkedIn remain the fallback.
 * No persistence, third-party SDK or production test hook.
 */
(() => {
  'use strict';
  const form = document.getElementById('contact-inquiry-form');
  if (!form || form.dataset.enhanced) return;
  form.dataset.enhanced = 'true';
  const services = ['seo-consultation', 'express-seo-diagnostic', 'technical-seo-audit', 'core-web-vitals',
    'seo-architecture', 'wordpress-optimization', 'woocommerce-optimization', 'analytics-configuration',
    'website-development', 'affiliate-architecture', 'custom-consulting', 'digital-growth'];
  const categories = ['partnership', 'editorial', 'seo-services', 'professional', 'other'];
  const fr = document.documentElement.lang.startsWith('fr');
  const select = form.elements.namedItem('service'), category = form.elements.namedItem('inquiry_category');
  const requested = new URLSearchParams(location.search).getAll('service');
  if (requested.length === 1 && services.includes(requested[0])) {
    select.value = requested[0]; category.value = 'seo-services';
  }
  const button = form.querySelector('[type=submit]'), status = document.getElementById('inquiry-status');
  const label = button.textContent;
  const transport = window.clInquiryTransport;
  const enabled = transport?.isConfigured() === true;
  // The HTML itself stays disabled even if JavaScript or configuration fails to load.
  form.addEventListener('submit', event => event.preventDefault());
  if (!enabled) {
    button.disabled = true;
    return;
  }
  form.querySelector('.inquiry-fields').disabled = false;
  button.disabled = false;
  form.dataset.submissionState = 'configured';
  document.getElementById('form-availability').textContent = fr
    ? 'Vous pouvez envoyer votre demande ici ou utiliser les liens courriel et LinkedIn ci-dessous.'
    : 'Send your inquiry here or use the email and LinkedIn links below.';
  // Activation requires publishing the reviewed provider-specific privacy notice first.
  document.getElementById('form-privacy').firstChild.textContent = fr
    ? 'Les renseignements saisis seront transmis pour répondre à votre demande. N’incluez aucun mot de passe, renseignement de paiement ou renseignement confidentiel sur vos clients. Aucun abonnement à une infolettre. '
    : 'The details you enter will be sent to respond to your inquiry. Do not include passwords, payment data or confidential customer data. No newsletter subscription. ';
  form.noValidate = true;
  let pending = false, complete = false, started = false;
  const track = (name, reason) => window.clTrackLeadEvent?.(name, {
    service_id: services.includes(select.value) ? select.value : 'unspecified',
    inquiry_category: categories.includes(category.value) ? category.value : 'unspecified',
    form_id: 'contact-inquiry', ...(reason ? { error_type: reason } : {})
  });
  const start = event => {
    if (!event.isTrusted || started || complete || !event.target.matches('input:not([type=hidden]),select,textarea')) return;
    started = true; track('form_start');
  };
  form.addEventListener('input', start); form.addEventListener('change', start);
  const controls = [...form.querySelectorAll('input:not([type=hidden]):not([name=_gotcha]),select,textarea')];
  const clearError = field => {
    field.setCustomValidity(''); field.removeAttribute('aria-invalid');
    const error = document.getElementById(field.id + '-error');
    if (error) {
      const described = (field.getAttribute('aria-describedby') || '').split(' ').filter(x => x && x !== error.id);
      if (described.length) field.setAttribute('aria-describedby', described.join(' ')); else field.removeAttribute('aria-describedby');
      error.remove();
    }
  };
  const fieldError = (field, message) => {
    field.setAttribute('aria-invalid', 'true');
    const error = document.createElement('p'); error.id = field.id + '-error'; error.className = 'field-error';
    error.textContent = message; field.after(error);
    field.setAttribute('aria-describedby', [field.getAttribute('aria-describedby'), error.id].filter(Boolean).join(' '));
  };
  controls.forEach(field => field.addEventListener('input', () => clearError(field)));
  const validate = () => {
    let first = null;
    controls.forEach(field => {
      clearError(field);
      if (field.required && !field.value.trim()) field.setCustomValidity(fr ? 'Veuillez remplir ce champ.' : 'Please complete this field.');
      if (field === category && !categories.includes(field.value)) field.setCustomValidity(fr ? 'Choisissez une catégorie.' : 'Choose a category.');
      if (field === select && field.value && !services.includes(field.value)) field.setCustomValidity(fr ? 'Choisissez un service de la liste.' : 'Choose a listed service.');
      if (field.name === 'website' && field.value) {
        try { if (!['https:', 'http:'].includes(new URL(field.value).protocol)) throw new Error(); }
        catch (_) { field.setCustomValidity(fr ? 'Entrez une URL commençant par https:// ou http://.' : 'Enter a URL starting with https:// or http://.'); }
      }
      if (!field.checkValidity()) {
        let message = fr ? 'Vérifiez ce champ.' : 'Check this field.';
        if (field.validity.valueMissing || field.validity.customError) message = field.validationMessage;
        else if (field.validity.typeMismatch) message = field.type === 'email'
          ? (fr ? 'Entrez une adresse courriel valide.' : 'Enter a valid email address.')
          : (fr ? 'Entrez une URL valide.' : 'Enter a valid URL.');
        else if (field.validity.tooLong) message = fr ? 'Raccourcissez ce texte.' : 'Shorten this text.';
        fieldError(field, message); first ||= field;
      }
    });
    if (first) {
      status.textContent = fr ? 'Vérifiez les champs indiqués avant l’envoi.' : 'Check the indicated fields before sending.';
      first.focus(); track('contact_form_error', 'validation');
    }
    return !first;
  };
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || complete || !validate()) return;
    if (form.elements.namedItem('_gotcha').value) return;
    pending = true; button.disabled = true; form.setAttribute('aria-busy', 'true');
    button.textContent = fr ? 'Envoi en cours…' : 'Sending…';
    status.textContent = fr ? 'Envoi de votre demande en cours.' : 'Sending your inquiry.';
    track('contact_form_submit_attempt');
    // Capture only allowlisted metadata before clearing or editing the form.
    const metadata = { service_id: services.includes(select.value) ? select.value : 'unspecified',
      inquiry_category: categories.includes(category.value) ? category.value : 'unspecified', form_id: 'contact-inquiry' };
    try {
      const body = Object.fromEntries(['name', 'email', 'company', 'website', 'message', '_gotcha']
        .map(key => [key, form.elements.namedItem(key).value.trim()]));
      await transport.submit({ ...body, language: fr ? 'fr-CA' : 'en-CA',
        service: services.includes(select.value) ? select.value : '', inquiry_category: metadata.inquiry_category });
      complete = true;
      window.clTrackLeadEvent?.('generate_lead', metadata);
      form.reset();
      status.textContent = fr ? 'Votre demande a été transmise. Merci. Je prendrai connaissance de votre projet.'
        : 'Your inquiry has been sent. Thank you. I will review your project.';
      button.textContent = fr ? 'Demande transmise' : 'Inquiry sent';
      status.focus();
    } catch (error) {
      const reason = error.reason || (error.name === 'AbortError' ? 'timeout' : 'network');
      status.textContent = reason === 'rate_limit'
        ? (fr ? 'Le service limite temporairement les envois. Réessayez plus tard ou écrivez-moi par courriel.' : 'Submissions are temporarily limited. Try later or contact me by email.')
        : (fr ? 'L’envoi n’a pas pu être confirmé. Vos champs sont conservés sur cette page. Vérifiez votre connexion ou écrivez-moi par courriel avant de réessayer.' : 'Submission could not be confirmed. Your fields remain on this page. Check your connection or email me before trying again.');
      track('contact_form_error', reason); button.textContent = label; status.focus();
    } finally {
      pending = false; button.disabled = complete; form.removeAttribute('aria-busy');
    }
  });
})();
