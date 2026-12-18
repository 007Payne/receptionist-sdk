# Receptionist.host SDK

Widget TypeScript pour accueillir les visiteurs à l’écrit et à la voix. Le composant isole ses styles dans un Shadow DOM. Ce dépôt contient le client et l’extension WordPress. Le service de configuration et de réponses est séparé.

## Installer

Créez un site dans [votre espace](https://receptionist.host/studio) en utilisant l’origine HTTPS exacte du site client. Collez le script fourni dans le pied de page.

```html
<script src="https://receptionist.host/widget.js" data-site-id="VOTRE_ID" defer></script>
```

Le widget s’ouvre en bas à droite. Ajoutez `data-open="true"` pour le déplier au chargement, ou `data-inline="mon-accueil"` pour utiliser un conteneur positionné de hauteur non nulle avec votre propre arrière-plan. Un seul widget par document. Un événement `window.dispatchEvent(new CustomEvent('receptionist:open'))` permet d’ouvrir le dialogue depuis un bouton du site.

### Guidage

Une fois le widget installé, choisissez « Choisir sur mon site » dans le Studio, ouvrez le site et cliquez sur la cible. Revenez enregistrer. L’opération transmet uniquement un identifiant ou une empreinte calculée dans le navigateur. Un changement de libellé ou de chemin peut nécessiter une nouvelle sélection. La sélection visuelle ne déclenche aucune action métier.

En mode avancé, associez une question à l’identifiant `tarifs`. La réponse indique l’élément visible portant `id="tarifs"` ou `data-avatar-id="tarifs"`. Échap arrête le guidage. Aucun HTML du site n’est envoyé au service.

### Actions

Ajoutez un script différé après le widget. Autorisez le nom de l’action sur une réponse dans votre espace.

```js
window.Receptionist.registerAction('prepareGuests', message => {
  const count = Number(message.match(/(\d+) voyageurs?/)?.[1])
  if (!Number.isInteger(count) || count < 1 || count > 10) return null
  return {
    label: 'Préremplir pour ' + count + ' voyageurs ?',
    run() {
      const field = document.getElementById('guests')
      field.value = String(count)
      field.dispatchEvent(new Event('input', { bubbles: true }))
    }
  }
})
```

Le premier callback prépare une proposition sans effet de bord. Il peut aussi retourner `{clarify: "Combien de voyageurs ?"}` pour demander une précision. Chaque nouveau message passe par l’API avant tout rappel. Seul un clic sur Confirmer lance `run`. Réservez ce mécanisme aux opérations locales réversibles. Aucune soumission, authentification ou opération financière implicite. Vérifiez les autorisations et paramètres de toute opération métier sur votre propre serveur.

### WordPress

Compressez le répertoire `wordpress` ou téléchargez [l’archive](https://receptionist.host/receptionist.zip). Installez et activez le ZIP puis saisissez l’identifiant dans Réglages, Receptionist.host. Le thème doit appeler `wp_footer`.

### Confidentialité et compilation

Le visiteur peut choisir le français ou l’anglais, afficher l’avatar illustré ou sa photo et signaler une réponse. Le signalement est volontaire et transmet la question et la réponse pour traitement. Les vues et ouvertures sont agrégées. Le script contacte son origine pour la configuration, le portrait et les réponses. Les messages et la question précédente sont transmis après interaction. Le navigateur peut utiliser un service externe pour la voix. Informez vos utilisateurs avant activation. En cas de CSP, autorisez le service pour script-src, connect-src et img-src ainsi que la feuille de style intégrée au Shadow DOM.

Avec Node 24.12 ou supérieur, lancez `npm ci` puis `npm run build`. Le script généré attend une API sur sa propre origine, aux routes POST JSON `/api/widget/config` ({id}) et `/api/widget/ask` ({id,message,previous,locale}). Les routes du même préfixe open, report et pick reçoivent respectivement {id}, {id,body} et {id,code,target}. Voir les types Config et Reply dans widget.ts. L’identifiant est public. N’insérez jamais de secret dans votre page.

SDK sous licence MIT avec icônes Tabler sous MIT. Extension WordPress sous GPL-2.0-or-later.

