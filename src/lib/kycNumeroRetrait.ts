/**
 * La règle qui décide si un numéro peut devenir numéro de retrait.
 *
 * ── Pourquoi elle vit ici, seule ────────────────────────────────────────────
 *
 * Cette règle existait en trois exemplaires : dans le widget Flutter
 * `SectionNumeroRetrait`, dans la page de création web, et nulle part dans le
 * flux de modification web — qui envoyait donc un champ libre sans rien
 * vérifier. Trois copies d'une règle anti-fraude, c'est la configuration qui a
 * produit le bug des préfixes (`TONDOPAYIN` émis vers l'opérateur pendant des
 * mois parce que la constante vivait à la main dans quatre fichiers).
 *
 * ── Pourquoi la vérification côté client n'est pas redondante ───────────────
 *
 * Le serveur vérifie déjà le KYC et refuse un numéro sans compte
 * (`ModificationsCagnotteController`, refus sur `kycOk === false`). Mais il ne
 * peut pas attraper le cas qui compte vraiment : deux chiffres intervertis ne
 * donnent pas une erreur, ils donnent **un AUTRE numéro valide, appartenant à
 * quelqu'un d'autre**. Le serveur l'accepte, à juste titre — il n'a aucun
 * moyen de savoir que ce n'était pas celui voulu.
 *
 * Le seul contrôle qui l'attrape est le **nom du titulaire** rapporté par
 * l'opérateur, montré à l'organisateur avant qu'il valide. Sur un champ
 * immuable une fois la collecte active (RÈGLE 3), c'est le dernier filet.
 *
 * ── Pourquoi Moov passe ─────────────────────────────────────────────────────
 *
 * Moov ne propose aucun KYC. Le refuser rendrait tout bénéficiaire Moov
 * inéligible alors que le serveur, lui, l'accepte : le même numéro serait
 * refusé d'un côté et accepté de l'autre. On le laisse donc passer avec un
 * avertissement — exactement ce que fait l'app.
 *
 * ⚠️ Ne pas confondre avec `useVerificationBeneficiaire`, qui sert au
 * REVERSEMENT et n'autorise QUE Airtel vérifié. Les deux règles diffèrent
 * volontairement : un reversement fait partir l'argent tout de suite, un
 * numéro de retrait enregistre une destination pour plus tard.
 */

/** États de la vérification — mêmes noms que l'enum `_KycStatut` de l'app. */
export type StatutKycRetrait =
  | 'idle'
  | 'en_cours'
  | 'ok'
  | 'echec'
  | 'indisponible'
  | 'moov_warning'

/** Réponse de `POST /api/mobile/kyc/verifier-numero`. */
export interface ReponseKycRetrait {
  operateur: string
  kyc_ok?: boolean
  titulaire?: string | null
  message?: string
}

export interface VerdictNumeroRetrait {
  statut: StatutKycRetrait
  /**
   * Nom du titulaire, renseigné par le serveur uniquement pour un compte
   * Airtel vérifié : `null` pour Moov, pour un numéro sans compte, et quand le
   * service est indisponible.
   */
  titulaire: string | null
  /**
   * Le numéro en E.164, prêt à être soumis — ou `null` si la vérification
   * n'autorise pas à aller plus loin. C'est le pendant de `_numeroPret` dans
   * l'app : tant qu'il vaut `null`, le bouton reste inerte.
   */
  numeroPret: string | null
  /** Message du serveur, affiché mot pour mot : l'écran et le refus doivent dire la même chose. */
  message: string
}

/** Format local gabonais attendu par l'API de vérification : `0XXXXXXXX`. */
export function estNumeroLocalComplet(local: string): boolean {
  return /^0\d{8}$/.test(local.trim())
}

/** `0XXXXXXXX` → `+241XXXXXXXX`. Le serveur normalise, mais on envoie ce que l'app envoie. */
export function versE164(local9: string): string {
  return `+241${local9.trim().slice(1)}`
}

/**
 * Traduit la réponse de l'opérateur en verdict.
 *
 * Miroir exact de `SectionNumeroRetrait._verifier()` :
 *
 * | opérateur | `kyc_ok` | statut         | numéro prêt |
 * |-----------|----------|----------------|-------------|
 * | airtel    | `true`   | `ok`           | oui         |
 * | airtel    | `false`  | `echec`        | non         |
 * | airtel    | absent   | `indisponible` | non         |
 * | moov      | —        | `moov_warning` | oui         |
 * | autre     | —        | `echec`        | non         |
 */
export function jugerNumeroRetrait(
  res: ReponseKycRetrait,
  local9: string,
): VerdictNumeroRetrait {
  let statut: StatutKycRetrait
  if (res.operateur === 'airtel') {
    statut = res.kyc_ok === true
      ? 'ok'
      : res.kyc_ok === false
        ? 'echec'
        : 'indisponible'
  } else if (res.operateur === 'moov') {
    statut = 'moov_warning'
  } else {
    statut = 'echec'
  }

  return {
    statut,
    // Le titulaire ne vaut que pour un compte réellement vérifié. Afficher un
    // nom sous un verdict incertain inviterait à s'y fier.
    titulaire: statut === 'ok' ? (res.titulaire ?? null) : null,
    numeroPret: statut === 'ok' || statut === 'moov_warning' ? versE164(local9) : null,
    message: res.message ?? '',
  }
}

/**
 * Verdict à afficher quand l'appel lui-même a échoué (réseau coupé, limite de
 * débit). On distingue ce cas d'un refus : le message doit dire « vérification
 * indisponible » et non « ce numéro n'a pas de compte ».
 */
export function verdictIndisponible(): VerdictNumeroRetrait {
  return {
    statut: 'indisponible',
    titulaire: null,
    numeroPret: null,
    message: "Vérification indisponible pour l'instant.",
  }
}
