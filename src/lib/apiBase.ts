/**
 * L'adresse du backend, décidée à UN seul endroit.
 *
 * ── Pourquoi ce fichier existe ──────────────────────────────────────────────
 *
 * Quatre modules portaient chacun leur copie de la ligne, et trois d'entre eux
 * se rabattaient sur `http://51.44.254.213` — une IP nue, en HTTP CLAIR. Ce
 * repli datait d'avant le domaine. Un build où `VITE_API_URL` manque aurait
 * donc envoyé les jetons de session et les numéros de téléphone en clair, sur
 * un canal que personne ne surveille, sans que rien ne le signale : le site
 * aurait eu l'air de marcher.
 *
 * Le repli HTTP a disparu. Il ne reste que l'API de production, en HTTPS.
 *
 * ── Pourquoi un repli, et pas une erreur ────────────────────────────────────
 *
 * Vite remplace `import.meta.env.VITE_API_URL` à la COMPILATION : une variable
 * absente est un fait de build, pas d'exécution. Lever une exception ici ne
 * ferait donc pas échouer le build, seulement blanchir l'écran du premier
 * visiteur — on échangerait une fuite silencieuse contre une panne totale.
 * On garde donc une valeur sûre, et on crie dans la console pour que l'oubli
 * se voie en recette.
 */

/** L'API de production. Repli sûr : même protocole, même domaine que le site. */
const PRODUCTION = 'https://api.tonji.ga'

const configuree = import.meta.env.VITE_API_URL as string | undefined

if (!configuree) {
  // Volontairement bruyant : c'est le seul signal disponible côté client.
  console.error(
    '[tonji] VITE_API_URL absente du build : repli sur ' +
      PRODUCTION +
      '. Vérifiez le fichier .env avant de publier.',
  )
}

/** Base de toutes les URLs d'API, sans barre oblique finale. */
export const API_BASE = (configuree ?? PRODUCTION).replace(/\/+$/, '')
