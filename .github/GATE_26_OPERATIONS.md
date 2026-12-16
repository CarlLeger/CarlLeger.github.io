# GATE 26 — Services et demandes professionnelles

État du candidat : brouillon uniquement. Aucune fusion, aucun déploiement et aucun envoi réel. La décision SteaForms remplace l’intégration Formspree prévue initialement.

## État livré

Les piliers `/services/` et `/fr/services/` existaient déjà : ils sont enrichis, sans nouvelle route concurrente. Trois forfaits et onze services présentent les prix de lancement en CAD, les limites, les exclusions et les accès nécessaires. Les consultations et communications clients restent exclusivement en français, au Québec et en Ontario francophone. Aucun résultat commercial, témoignage ou délai garanti n’est ajouté.

Les deux pages Contact gardent leurs formulaires natifs et leur design. Le HTML contient un fieldset et un bouton désactivés, aucune action externe, une explication et des liens courriel/LinkedIn utilisables sans JavaScript. La présélection `?service=` accepte un seul identifiant connu et conserve la canonique sans paramètre. Les champs ne sont pas enregistrés dans le navigateur.

## Configuration future de SteaForms

`assets/js/inquiry-config.js` contient `enabled: false`, `endpoint: null`, `allowedOrigin: null` et `verificationStatus: 'unverified'`. Cet état fait partie des contrôles de cette PR. Aucun endpoint actif n’est inventé. SteaForms sera développé et exploité dans un projet distinct.

`inquiry-transport.js` est un adaptateur de navigateur indépendant du fournisseur. Il refuse toute configuration non vérifiée, tout protocole autre que HTTPS, les identifiants dans l’URL, les paramètres, les fragments et une origine différente de `allowedOrigin`. La configuration est publique : aucun jeton privé, secret ou compte privilégié ne doit y être placé. Changer uniquement le nom du fournisseur n’active rien.

L’activation nécessitera une autre modification examinée : endpoint réel autorisé et testé, origine exacte, contrat confirmé, notice de confidentialité propre au service mise à jour, contrôles opérationnels vérifiés, puis `enabled: true` et `verificationStatus: 'verified'`. Le contrôle statique volontairement restrictif devra être adapté et la totalité de la QA relancée. L’état actuel peut servir de site avec contact par courriel/LinkedIn; il ne constitue pas un formulaire opérationnel.

## Contrat proposé, à confirmer avec le futur backend

Identifiant local : `inquiry-json-v1`. Il s’agit d’une proposition d’interface, pas de la description d’une API SteaForms existante.

- Requête HTTPS `POST`, `Content-Type: application/json`, `Accept: application/json`, sans cookies ni authentification privée; redirections refusées, référent réduit à l’origine, délai client de 20 secondes.
- Corps limité à `name`, `email`, `company`, `website`, `inquiry_category`, `service`, `message`, `language`, `_gotcha`. `language` vaut `en-CA` ou `fr-CA`. Les catégories et services utilisent les listes fermées de `contact.js`.
- Le backend devra valider et limiter les mêmes champs (nom 120, courriel 254, entreprise 160, URL 2048, message 5000 caractères), gérer le honeypot, les abus et la limitation de débit, et ignorer les champs inconnus. La validation client ne remplace jamais la validation serveur.
- Succès : réponse HTTP 2xx de type JSON contenant strictement `ok: true` après acceptation durable de la demande. Un simple clic, une réponse HTML, un corps invalide ou `ok: false` ne produit pas de lead.
- Erreurs : HTTP 4xx/5xx; `429` pour limitation. Les détails externes ne sont jamais insérés dans le DOM. Les messages visibles sont locaux et traduits. Les champs sont conservés seulement en mémoire sur la page pour une nouvelle tentative; l’interface avertit si l’acceptation ne peut être confirmée.
- Une requête cross-origin JSON nécessite un prévol `OPTIONS` autorisant l’origine exacte du site, la méthode POST et les en-têtes Content-Type/Accept. Le futur backend doit fournir CORS et contrôler l’origine; une liste CORS seule n’est pas une protection contre les robots.
- Le double envoi est bloqué dans une instance de page. Une idempotence durable, une file fiable, la délivrabilité, les alertes de quota et l’observabilité appartiennent au backend futur. Une panne réseau après acceptation peut nécessiter une vérification humaine avant nouvel envoi.

Aucun envoi HTML natif n’est configuré tant qu’il n’existe pas de contrat backend testé pour ce mode. Sans JavaScript, le repli reste le courriel et LinkedIn.

## Confidentialité et exploitation avant activation

Le fournisseur futur, l’hébergement, les sous-traitants, les lieux de traitement, les durées de conservation, les modalités de suppression, les journaux techniques et le destinataire doivent être établis par le propriétaire. Définir les droits d’accès, sauvegardes, rotation des secrets côté serveur, procédure d’incident, anti-abus et effacement. Examiner si une EFVP, une entente écrite ou d’autres obligations québécoises/canadiennes s’appliquent. Aucune conformité juridique n’est certifiée par cette PR.

La politique actuelle explique que le formulaire est inactif et que courriel/LinkedIn ont leurs propres conditions. Avant activation, publier une notice exacte sur les finalités, destinataires, transferts, conservation et moyen d’exercer ses droits. Ne pas demander de mots de passe, cartes de paiement ou exports clients. Aucun consentement marketing supplémentaire n’est requis.

Le site ne charge aucun SDK de formulaire. Une future CSP doit autoriser uniquement l’origine API confirmée dans `connect-src`, tout en tenant compte des scripts existants et de Google soumis au consentement. Cette PR ne prétend pas configurer des en-têtes HTTP que GitHub Pages ne fournit pas ici.

## GA4

La propriété et le consentement existants ne changent pas : `G-3KXQFTWTBD`, consentement explicite avant requête Google, filtrage du domaine et de l’automatisation, URLs de page/référent sans paramètres. Les noms, courriels, messages, entreprises et URLs saisies ne sont jamais des paramètres d’événement.

Événements : `service_cta_click`, `contact_cta_click`, `form_start`, `contact_form_submit_attempt`, `generate_lead`, `contact_form_error`. Les liens courriel/LinkedIn gardent `contact_click`; l’affiliation conserve ses événements existants. Les paramètres sont des valeurs contrôlées : service, catégorie, langue, type de page, emplacement et type d’erreur. Le changement de langue ne constitue pas un clic commercial. Le formulaire inactif ne déclenche aucun début, tentative ou lead.

Vérification en lecture seule dans la session du propriétaire le 15 décembre 2026 : la mesure améliorée « Interactions avec les formulaires » est désactivée sur le flux CarlLeger GitHub Pages. Le drapeau du `form_start` manuel a donc été libéré dans le candidat. Revérifier avant publication pour éviter une double collecte; si cette option est réactivée, maintenir une seule source de mesure. Aucun réglage live n’a été enregistré.

Après activation et autorisation d’un test réel : vérifier la réception d’un seul `generate_lead` après une acceptation backend. Dans Administration → Affichage des données → Événements, déclarer le nom exact `generate_lead` comme événement clé. Ne pas classer les clics, débuts, tentatives ou erreurs comme leads. Aucun événement clé n’a été créé pendant cette mission. Les tests actuels inspectent uniquement une dataLayer simulée; ils ne prouvent pas la réception GA4.

## Qualification et paiement ultérieur

Sélection → courriel/LinkedIn maintenant, demande SteaForms après activation → qualification → confirmation de portée → devis écrit accepté → facture ou lien Stripe autorisé → livraison. Aucun checkout, produit Stripe, abonnement ou lien de paiement n’est créé. Le site ne collecte aucune donnée de paiement.

Avant tout paiement : confirmer identité du client, capacité de livraison, langue, livrables, accès, exclusions, révisions, frais de tiers, taxes applicables, échéancier convenu et conditions d’annulation. Le propriétaire doit confirmer son statut fiscal et ses compétences/capacités pour chaque mandat; ne pas présenter cette PR comme une certification professionnelle. Tout dépassement nécessite un avenant, sans engagement illimité. Les prix approuvés restent inchangés; leurs risques économiques figurent dans le rapport privé.

## Validation reproductible

Les dépendances optionnelles de QA sont confinées à `.github/qa/`, avec versions et lockfile. Elles ne sont ni nécessaires au site public ni incluses dans Pages. Installer avec `npm ci --ignore-scripts --no-audit --no-fund` depuis ce dossier. Définir `QA_NODE_MODULES` si elles sont déjà installées ailleurs; définir `CHROME_PATH` pour un autre Chrome compatible.

Depuis la racine du worktree :

```text
python .github/scripts/lead_acquisition_check.py
python .github/scripts/gsc_ownership.py validate --root .
python -m unittest discover -s .github/tests -v
node --check assets/js/analytics.js
node --check assets/js/contact.js
node --check assets/js/inquiry-config.js
node --check assets/js/inquiry-transport.js
```

Définir `QA_SITE_ROOT` sur la source, puis sur le répertoire extrait du véritable artefact Pages, et `QA_OUT` sur un dossier privé extérieur au contenu public. Exécuter `node .github/qa/lead_acquisition.mjs`, puis `node .github/qa/performance.mjs` sur l’artefact. Le script de navigateur intercepte toutes les requêtes externes; sa seule URL API est un domaine réservé `.invalid` injecté par le test. Google est simulé et aucun lien affilié n’est suivi. Le scénario configuré ne modifie jamais la configuration livrée.

Le workflow GSC existant fabrique le candidat avec l’action officielle Jekyll Pages, contrôle source, sortie et archive, puis produit `gsc-ownership-candidate`. Il n’est pas modifié. Le nouveau workflow de services est en lecture seule et ajoute le contrôle bilingue/statique, sans déploiement. Vérifier le SHA et le build de la PR, extraire l’archive sans traversée de chemins ni liens symboliques, puis auditer cette sortie. Les scores Lighthouse sont des observations de laboratoire; TBT ne mesure pas l’INP terrain. Axe et les essais clavier ne constituent pas une certification WCAG complète.

Préserver les 58 URL canoniques, 29 paires, les destinations et attributs des 112 éléments de fournisseur/affiliation, robots, sitemap, token et fichier Google de 53 octets (SHA-256 `97156846208ead9b3ea31f8e1509b888cc6f601cb0c110ed98ce57bc1c2642ae`). Les deux piliers existaient déjà : aucune expansion artificielle à 60 URL n’est attendue.

## Limite de cette livraison

Formspree reste retiré du runtime et son compte n’est pas modifié. Aucun formulaire en double ni abonnement. Aucun backend SteaForms dans ce dépôt. Les configurations live GA4/GSC/Stripe, la propriété Search Console, l’indexation et le sitemap soumis ne sont pas modifiés. La PR doit rester Draft; seule une autorisation humaine ultérieure pourra permettre la production.
