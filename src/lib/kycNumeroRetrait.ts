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
 * ── Pourquoi Moov ne passe PAS (décision de Daniel, 2026-12-07) ─────────────
 *
 * Nous n'avons **pas d'API de décaissement Moov**. Un numéro Moov gravé comme
 * numéro de retrait rendrait la collecte **inencaissable** — et le numéro est
 * immuable dès qu'elle est active (RÈGLE 3), donc c'est irrattrapable.
 *
 * Moov était auparavant accepté ici avec un simple avertissement, en miroir de
 * l'app. Il n'était bloqué en pratique que par accident : aucune ligne Moov
 * n'étant ACTIVE en configuration, la détection d'opérateur rendait
 * « inconnu ». Le jour où quelqu'un aurait activé Moov pour laisser ses
 * numéros COTISER, Moov serait devenu accepté comme destination de
 * reversement, en silence.
 *
 * ── Qui décide, maintenant ──────────────────────────────────────────────────
 *
 * Le **serveur**. `POST /api/mobile/kyc/verifier-numero` renvoie `accepte`,
 * issu de `VerificationNumeroRetrait::accepte()` : l'opérateur doit savoir
 * décaisser (capacité `payout` du couple opérateur/pays, lue en configuration
 * et non écrite en dur) ET le compte doit être vérifié.
 *
 * La table ci-dessous reste le repli pour un serveur antérieur au 2026-12-07,
 * qui ne renvoie pas `accepte`. Elle n'est jamais plus permissive que lui.
 */

/**
 * États de la vérification.
 *
 * `payout_impossible` remplace l'ancien `moov_warning` : ce n'est plus un
 * avertissement que l'on pouvait outrepasser, c'est un refus. Le renommer
 * plutôt que de changer son sens évite qu'un écran continue de l'afficher
 * comme une simple mise en garde.
 */
export type StatutKycRetrait =
  | 'idle'
  | 'en_cours'
  | 'ok'
  | 'echec'
  | 'indisponible'
  | 'payout_impossible'

/** Réponse de `POST /api/mobile/kyc/verifier-numero`. */
export interface ReponseKycRetrait {
  /** Décision du serveur. Absente si le serveur est antérieur au 2026-12-07. */
  accepte?: boolean
  /** Motif du refus : payout_indisponible · operateur_inconnu · sans_compte · verification_indisponible. */
  motif?: string | null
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
 * Traduit la réponse du serveur en verdict.
 *
 * | cas | statut | numéro prêt |
 * |---|---|---|
 * | `accepte: true` | `ok` | oui |
 * | `accepte: false`, motif `payout_indisponible` | `payout_impossible` | **non** |
 * | `accepte: false`, motif `sans_compte` | `echec` | non |
 * | `accepte: false`, autre motif | `indisponible` | non |
 *
 * Repli si le serveur ne renvoie pas `accepte` (antérieur au 2026-12-07) :
 * seul `airtel` + `kyc_ok === true` passe. Moov et tout autre opérateur sont
 * refusés — jamais plus permissif que le serveur.
 */
export function jugerNumeroRetrait(
  res: ReponseKycRetrait,
  local9: string,
): VerdictNumeroRetrait {
  const message = res.message ?? ''

  // ── Chemin normal : le serveur a tranché ───────────────────────────────────
  if (typeof res.accepte === 'boolean') {
    if (res.accepte) {
      return {
        statut: 'ok',
        titulaire: res.titulaire ?? null,
        numeroPret: versE164(local9),
        message,
      }
    }

    return {
      statut: res.motif === 'payout_indisponible'
        ? 'payout_impossible'
        : res.motif === 'sans_compte'
          ? 'echec'
          : res.motif === 'operateur_inconnu'
            ? 'echec'
            : 'indisponible',
      titulaire: null,
      numeroPret: null,
      message,
    }
  }

  // ── Repli : serveur antérieur, qui ne rend que des faits ──────────────────
  const accepte = res.operateur === 'airtel' && res.kyc_ok === true

  return {
    statut: accepte
      ? 'ok'
      : res.operateur !== 'airtel'
        ? 'payout_impossible'
        : res.kyc_ok === false
          ? 'echec'
          : 'indisponible',
    // Le titulaire ne vaut que pour un compte réellement vérifié. Afficher un
    // nom sous un verdict incertain inviterait à s'y fier.
    titulaire: accepte ? (res.titulaire ?? null) : null,
    numeroPret: accepte ? versE164(local9) : null,
    message,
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
