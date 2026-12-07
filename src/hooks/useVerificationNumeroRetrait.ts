import { useCallback, useEffect, useRef, useState } from 'react'
import { verifierNumeroRetrait } from '@/lib/cagnottesApi'
import {
  estNumeroLocalComplet,
  jugerNumeroRetrait,
  verdictIndisponible,
  type StatutKycRetrait,
  type VerdictNumeroRetrait,
} from '@/lib/kycNumeroRetrait'

/**
 * Vérifie auprès de l'opérateur qu'un numéro peut devenir numéro de retrait,
 * et récupère le nom de son titulaire.
 *
 * La règle du verdict vit dans `@/lib/kycNumeroRetrait` — voir là-bas pourquoi
 * Moov est REFUSÉ (pas d'API de décaissement) et pourquoi cette vérification
 * n'est pas redondante avec celle du serveur. Ce hook ne gère que le QUAND et
 * les conditions de course.
 *
 * ── Quand la vérification part ──────────────────────────────────────────────
 *
 * Dès que la saisie atteint neuf chiffres au format local, comme dans l'app
 * (`SectionNumeroRetrait` déclenche « automatiquement la vérification quand le
 * numéro saisi est complet »). Pas à la sortie du champ : sur une feuille où
 * le bouton est juste sous l'entrée, l'organisateur ne sort pas du champ, il
 * appuie — et il appuierait avant d'avoir vu le nom du titulaire.
 */
export interface VerificationNumeroRetrait extends VerdictNumeroRetrait {
  /** Vrai pendant l'appel. `statut` vaut alors `en_cours`. */
  enCours: boolean
  /** Remet tout à zéro (fermeture de la feuille, changement de choix). */
  reinitialiser: () => void
}

const REPOS: VerdictNumeroRetrait = {
  statut: 'idle',
  titulaire: null,
  numeroPret: null,
  message: '',
}

export function useVerificationNumeroRetrait(numeroLocal: string): VerificationNumeroRetrait {
  const [verdict, setVerdict] = useState<VerdictNumeroRetrait>(REPOS)

  // Numéro effectivement vérifié : évite de relancer l'appel pour une saisie
  // inchangée (un caractère ajouté puis retiré, par exemple).
  const verifieRef = useRef<string | null>(null)
  // Une réponse tardive ne doit pas écraser le verdict d'un numéro plus récent.
  const demandeRef = useRef(0)

  const reinitialiser = useCallback(() => {
    demandeRef.current += 1
    verifieRef.current = null
    setVerdict(REPOS)
  }, [])

  useEffect(() => {
    const local = numeroLocal.trim()

    // Saisie incomplète : rien à demander, et tout verdict précédent devient
    // caduc. Laisser le nom du numéro d'avant sous un numéro en cours de
    // correction produirait exactement la méprise qu'on cherche à empêcher.
    if (!estNumeroLocalComplet(local)) {
      if (verifieRef.current !== null || verdict.statut !== 'idle') {
        reinitialiser()
      }
      return
    }

    if (local === verifieRef.current) return

    const demande = ++demandeRef.current
    setVerdict({ ...REPOS, statut: 'en_cours' })

    let annule = false
    verifierNumeroRetrait(local)
      .then(res => {
        if (annule || demande !== demandeRef.current) return
        verifieRef.current = local
        setVerdict(jugerNumeroRetrait(res, local))
      })
      .catch(() => {
        if (annule || demande !== demandeRef.current) return
        // On ne mémorise PAS le numéro comme vérifié : il faut pouvoir
        // réessayer sans avoir à le retaper différemment.
        setVerdict(verdictIndisponible())
      })

    return () => { annule = true }
    // `verdict.statut` est lu pour éviter une remise à zéro inutile, mais ne
    // doit pas déclencher l'effet : seul le numéro le pilote.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numeroLocal, reinitialiser])

  return {
    ...verdict,
    enCours: verdict.statut === 'en_cours',
    reinitialiser,
  }
}

/** Couleur et icône associées à un statut, pour un affichage homogène. */
export function apparenceStatut(statut: StatutKycRetrait): {
  couleur: 'success' | 'error' | 'warning' | 'neutre'
  icone: '✓' | '✕' | '!' | '?' | null
} {
  switch (statut) {
    case 'ok':             return { couleur: 'success', icone: '✓' }
    case 'echec':          return { couleur: 'error',   icone: '✕' }
    case 'payout_impossible':   return { couleur: 'warning', icone: '!' }
    case 'indisponible':   return { couleur: 'neutre',  icone: '?' }
    default:               return { couleur: 'neutre',  icone: null }
  }
}
