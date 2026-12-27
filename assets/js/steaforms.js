/* Optional native SteaForms client. No changes to legacy/provider globals.
 * Credentials, messages and Turnstile tokens are never persisted or logged.
 */
(() => {
  'use strict';
  const initialize = () => {
    const c = window.clSteaFormsConfig;
    let endpoint = '';
    try {
      const api = new URL(c.apiOrigin);
      if (
        c.enabled === true &&
        c.verificationStatus === 'verified' &&
        c.privacyNoticeApproved === true &&
        c.pageOrigin === 'https://carlleger.github.io' &&
        location.origin === c.pageOrigin &&
        api.origin === c.apiOrigin &&
        api.protocol === 'https:' &&
        !api.username &&
        !api.password &&
        typeof c.publicFormId === 'string' &&
        /^[A-Za-z0-9-]{1,80}$/.test(c.publicFormId) &&
        typeof c.siteKey === 'string' &&
        /^[A-Za-z0-9_-]{10,100}$/.test(c.siteKey) &&
        window.fetch &&
        window.AbortController &&
        window.crypto?.randomUUID
      ) {
        endpoint = `${api.origin}/api/v1/forms/${c.publicFormId}/submissions`;
      }
    } catch (_) {
      /* Missing configuration leaves HTML hidden and controls disabled. */
    }
    if (!endpoint) return;

    let sdk;
    const loadSDK = () => {
      if (window.turnstile) return Promise.resolve(window.turnstile);
      if (sdk) return sdk;
      sdk = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        let settled = false;
        const finish = (ok) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (ok && window.turnstile) resolve(window.turnstile);
          else {
            script.remove();
            sdk = null;
            reject(new Error('Challenge unavailable'));
          }
        };
        const timer = setTimeout(() => finish(false), 10000);
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.addEventListener('load', () => finish(true), { once: true });
        script.addEventListener('error', () => finish(false), { once: true });
        document.head.append(script);
      });
      return sdk;
    };

    for (const root of document.querySelectorAll('[data-steaforms-root]')) {
      const form = root.querySelector('form');
      if (!form || form.dataset.sfEnhanced) continue;
      form.dataset.sfEnhanced = 'true';
      const fr = document.documentElement.lang.startsWith('fr');
      const text = fr
        ? {
            ready:
              'Remplissez les champs requis. La vérification anti-abus se chargera à votre première interaction.',
            send: 'Envoyer la demande',
            loading: 'Envoi en cours…',
            sending: 'Envoi de votre demande en cours. Veuillez patienter.',
            success:
              'Votre demande a été enregistrée. Merci. Aucun courriel automatique ne sera envoyé.',
            sent: 'Demande enregistrée',
            invalid: 'Vérifiez les champs indiqués avant l’envoi.',
            required: 'Veuillez remplir ce champ.',
            email: 'Entrez une adresse courriel valide.',
            field: 'Vérifiez ce champ et sa longueur.',
            challengeLoading: 'Chargement de la vérification anti-abus…',
            challengeError:
              'La vérification anti-abus est indisponible. Vos champs sont conservés. Réessayez la vérification ou utilisez les liens de contact existants.',
            expired: 'La vérification a expiré. Attendez son renouvellement avant l’envoi.',
            error:
              'L’enregistrement n’a pas pu être confirmé. Vos champs sont conservés. Réessayez plus tard ou utilisez les liens de contact existants.',
            rate: 'Les envois sont temporairement limités. Vos champs sont conservés. Réessayez plus tard.',
            unavailable:
              'Le service est temporairement indisponible. Vos champs sont conservés. Réessayez plus tard.',
          }
        : {
            ready:
              'Complete the required fields. Abuse protection loads after your first interaction.',
            send: 'Send inquiry',
            loading: 'Sending…',
            sending: 'Sending your inquiry. Please wait.',
            success: 'Your inquiry has been stored. Thank you. No automatic email will be sent.',
            sent: 'Inquiry stored',
            invalid: 'Check the indicated fields before sending.',
            required: 'Please complete this field.',
            email: 'Enter a valid email address.',
            field: 'Check this field and its length.',
            challengeLoading: 'Loading abuse protection…',
            challengeError:
              'Abuse protection is unavailable. Your fields are preserved. Retry the check or use the existing contact links.',
            expired: 'The check has expired. Wait for it to refresh before sending.',
            error:
              'Storage could not be confirmed. Your fields are preserved. Retry later or use the existing contact links.',
            rate: 'Submissions are temporarily limited. Your fields are preserved. Retry later.',
            unavailable:
              'The service is temporarily unavailable. Your fields are preserved. Retry later.',
          };
      const status = root.querySelector('[data-sf-status]');
      const button = form.querySelector('[type="submit"]');
      const fields = form.querySelector('fieldset');
      const slot = root.querySelector('[data-sf-challenge]');
      const retry = root.querySelector('[data-sf-retry]');
      const inputs = ['name', 'email', 'message'].map((name) => form.elements.namedItem(name));
      let token = '',
        widget = null,
        challengePending = false,
        pending = false,
        complete = false;
      let previousContent = '',
        key = '';
      const buttons = () => {
        button.disabled = pending || complete || !token;
      };
      const announce = (message, state, focus = false) => {
        status.textContent = message;
        form.dataset.state = state;
        if (focus) status.focus();
      };
      const challengeFailure = () => {
        token = '';
        retry.hidden = false;
        buttons();
        if (!pending && !complete) announce(text.challengeError, 'error');
      };
      const prepareChallenge = async () => {
        if (challengePending || pending || complete || widget !== null) return;
        challengePending = true;
        retry.hidden = true;
        announce(text.challengeLoading, 'loading-challenge');
        try {
          const api = await loadSDK();
          widget = api.render(slot, {
            sitekey: c.siteKey,
            action: 'submission',
            language: fr ? 'fr' : 'en',
            size: matchMedia('(max-width: 30rem)').matches ? 'compact' : 'normal',
            callback: (value) => {
              token = typeof value === 'string' && value.length <= 2048 ? value : '';
              buttons();
              if (token && ['loading-challenge', 'challenge-expired'].includes(form.dataset.state))
                announce(text.ready, 'ready');
            },
            'expired-callback': () => {
              token = '';
              buttons();
              if (!pending && !complete) announce(text.expired, 'challenge-expired');
            },
            'error-callback': challengeFailure,
          });
        } catch (_) {
          challengeFailure();
        } finally {
          challengePending = false;
        }
      };
      const resetChallenge = () => {
        token = '';
        buttons();
        if (widget !== null) {
          try {
            window.turnstile.reset(widget);
          } catch (_) {
            widget = null;
            retry.hidden = false;
          }
        }
      };
      retry.addEventListener('click', () => {
        if (widget !== null) {
          try {
            announce(text.challengeLoading, 'loading-challenge');
            window.turnstile.reset(widget);
            retry.hidden = true;
          } catch (_) {
            widget = null;
            void prepareChallenge();
          }
        } else void prepareChallenge();
      });
      const clearError = (field) => {
        field.removeAttribute('aria-invalid');
        field.setCustomValidity('');
        const error = root.querySelector(`#${field.id}-error`);
        if (error) {
          const ids = (field.getAttribute('aria-describedby') || '')
            .split(' ')
            .filter((id) => id && id !== error.id);
          if (ids.length) field.setAttribute('aria-describedby', ids.join(' '));
          else field.removeAttribute('aria-describedby');
          error.remove();
        }
      };
      inputs.forEach((field) => field.addEventListener('input', () => clearError(field)));
      form.addEventListener(
        'focusin',
        () => {
          void prepareChallenge();
        },
        { once: true },
      );
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (pending || complete) return;
        let first;
        for (const field of inputs) {
          clearError(field);
          if (field.required && !field.value.trim()) field.setCustomValidity(text.required);
          if (!field.checkValidity()) {
            const error = document.createElement('p');
            error.id = `${field.id}-error`;
            error.className = 'sf-error';
            error.textContent =
              field.validity.valueMissing || field.validity.customError
                ? text.required
                : field.validity.typeMismatch
                  ? text.email
                  : text.field;
            field.setAttribute('aria-invalid', 'true');
            field.after(error);
            field.setAttribute(
              'aria-describedby',
              [field.getAttribute('aria-describedby'), error.id].filter(Boolean).join(' '),
            );
            first ||= field;
          }
        }
        if (first) {
          announce(text.invalid, 'validation-error');
          first.focus();
          return;
        }
        if (form.elements.namedItem('_gotcha').value || !token) return;
        const content = Object.fromEntries(inputs.map((field) => [field.name, field.value.trim()]));
        const serialized = JSON.stringify(content);
        if (serialized !== previousContent || !key) {
          previousContent = serialized;
          key = crypto.randomUUID();
        }
        pending = true;
        fields.disabled = true;
        buttons();
        form.setAttribute('aria-busy', 'true');
        button.textContent = text.loading;
        announce(text.sending, 'loading');
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 20000);
        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            credentials: 'omit',
            redirect: 'error',
            referrerPolicy: 'origin',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
              'Idempotency-Key': key,
            },
            body: JSON.stringify({ ...content, _gotcha: '', cf_turnstile_response: token }),
            signal: controller.signal,
          });
          if (![200, 201].includes(response.status))
            throw {
              reason:
                response.status === 429
                  ? 'rate'
                  : response.status === 503
                    ? 'unavailable'
                    : 'error',
            };
          if (!/^application\/json\b/i.test(response.headers.get('content-type') || ''))
            throw { reason: 'error' };
          const body = await response.text();
          if (body.length > 16384 || JSON.parse(body)?.ok !== true) throw { reason: 'error' };
          complete = true;
          form.reset();
          previousContent = '';
          key = '';
          button.textContent = text.sent;
          announce(text.success, 'success', true);
          // No arguments: never expose form values, IDs or tokens to analytics.
          // Measurement failure must not change the confirmed storage outcome.
          try { window.clTrackSteaFormsLead?.(); } catch (_) { /* Optional measurement. */ }
        } catch (error) {
          button.textContent = text.send;
          announce(text[error.reason] || text.error, 'error', true);
        } finally {
          clearTimeout(timeout);
          pending = false;
          fields.disabled = complete;
          form.removeAttribute('aria-busy');
          resetChallenge();
        }
      });
      form.noValidate = true;
      fields.disabled = false;
      root.hidden = false;
      announce(text.ready, 'ready');
      buttons();
    }
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();
