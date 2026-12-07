/**
 * API cagnottes — miroir de CagnottesRepositoryHttp (Flutter).
 * Liste : GET /api/mobile/cagnottes → { data: RawCagnotte[] }
 * Détail: GET /api/mobile/cagnottes/:id → { cagnotte: RawCagnotte }
 *         (RawCagnotte contient participants/historique/sorties imbriqués)
 */

import { api, ApiError } from '@/lib/api'

// ── Types wire (JSON backend) ─────────────────────────────────────────────────

export type TypeCagnotteWire  = 'tontine_periodique' | 'cagnotte_ouverte'
export type StatutWire        = 'active' | 'en_cours' | 'cloturee'
export type RoleWire          = 'gerant' | 'cotiseur'
export type PeriodiciteWire   = 'hebdomadaire' | 'mensuelle'
export type JourSemaineWire   = 'lundi'|'mardi'|'mercredi'|'jeudi'|'vendredi'|'samedi'|'dimanche'
export type FreqPenaliteWire  = 'heure' | 'jour'
export type StatutPaiementWire = 'paye' | 'en_retard' | string
// Visibilité d'une cagnotte (miroir enum Visibilite Dart) — wire « prive » | « public ».
export type VisibiliteWire    = 'prive' | 'public'
// Cycle de modération (miroir enum StatutValidation Dart) — snake_case.
export type StatutValidationWire = 'non_requis' | 'en_attente' | 'approuvee' | 'rejetee' | 'suspendue'

export interface RawParticipant {
  id: string
  nom: string
  prenom: string
  numero_masque: string
  statut_paiement?: StatutPaiementWire | null
  montant_paye?: number
  date_dernier_paiement?: string | null
  operateur?: string
  operateur_logo?: string
  is_me?: boolean
  ordre_passage?: number
  numero_retrait_masque?: string | null
  est_compte_light?: boolean
  montant_recu_reversement?: number | null
}

export interface RawPaiement {
  id: string
  participant_id?: string
  participant_nom?: string
  montant: number
  date: string
  commentaire?: string | null
}

export interface RawReversement {
  id: string
  beneficiaire_nom?: string
  beneficiaire_numero?: string
  montant: number
  date: string
}

export interface RawCagnotte {
  reference: string
  titre: string
  type: TypeCagnotteWire
  statut: StatutWire
  montant_collecte: number
  nombre_participants: number
  nombre_inscrits: number
  date_creation: string
  role_utilisateur: RoleWire
  date_fin?: string | null
  montant_cible?: number | null
  montant_par_cycle?: number | null
  montant_avec_frais?: number | null
  periodicite?: PeriodiciteWire | null
  intervalle?: number
  jour_semaine?: JourSemaineWire | null
  jour_mois?: number | null
  numero_retrait_masque?: string | null
  rotation_terminee?: boolean
  penalite_active?: boolean
  penalite_montant?: number | null
  penalite_frequence?: FreqPenaliteWire | null
  penalite_courante?: number
  reversement_auto?: boolean
  reversement_auto_frequence_mois?: number | null
  prochain_retrait?: string | null
  // Visibilité & modération (cagnottes publiques — feature P2).
  visibilite?: VisibiliteWire | null
  statut_validation?: StatutValidationWire | null
  description?: string | null
  // Nom du créateur — renseigné uniquement dans les réponses publiques (Explorer / détail).
  createur?: string | null
  // champs présents uniquement dans la réponse détail
  participants?: RawParticipant[]
  historique?: RawPaiement[]
  sorties?: RawReversement[]
  prochain_beneficiaire?: { nom?: string; prenom?: string; is_me?: boolean; ordre?: number } | null
}

// ── Modèle applicatif ─────────────────────────────────────────────────────────

export type TypeCagnotte    = 'tontine' | 'cotisation'
export type StatutCagnotte  = 'active' | 'en_cours' | 'cloturee'
export type RoleUtilisateur = 'gerant' | 'cotiseur'
export type Periodicite     = 'hebdomadaire' | 'mensuelle'
export type StatutPaiement  = 'paye' | 'en_attente' | 'en_retard'
// Visibilité applicative (miroir enum Visibilite Dart).
export type Visibilite      = 'prive' | 'public'
// Statut de modération applicatif (miroir enum StatutValidation Dart).
export type StatutValidation = 'non_requis' | 'en_attente' | 'approuvee' | 'rejetee' | 'suspendue'

// Libellé court du badge de statut affiché sur la carte créateur (miroir getter Dart `badge`).
export function badgeStatutValidation(s: StatutValidation): string {
  switch (s) {
    case 'en_attente': return 'En attente de validation'
    case 'approuvee':  return 'Publique'
    case 'rejetee':    return 'Refusée'
    case 'suspendue':  return 'Suspendue'
    default:           return ''
  }
}

// Désérialise la visibilité ; tout ce qui n'est pas « public » est privé (miroir Dart).
function visibiliteFromWire(v?: string | null): Visibilite {
  return v === 'public' ? 'public' : 'prive'
}

// Désérialise le statut de modération ; « non_requis » si absent/inconnu (miroir Dart).
function statutValidationFromWire(v?: string | null): StatutValidation {
  switch (v) {
    case 'en_attente': return 'en_attente'
    case 'approuvee':  return 'approuvee'
    case 'rejetee':    return 'rejetee'
    case 'suspendue':  return 'suspendue'
    default:           return 'non_requis'
  }
}

export interface Participant {
  id: string
  nom: string
  prenom: string
  initiales: string
  nomComplet: string
  numeroMasque: string
  statutPaiement: StatutPaiement
  montantPaye: number
  dateDernierPaiement?: string
  operateur: string
  estMoi: boolean
  ordrePassage: number
  numeroRetraitMasque?: string
  estCompteLight: boolean
  montantRecu?: number
}

export interface Paiement {
  id: string
  participantId: string
  participantNom: string
  montant: number
  date: string
  /**
   * Commentaire libre laisse par le cotisant au moment de payer.
   * Le backend ne le renvoie qu'au gerant de la cagnotte et a l'auteur du
   * paiement : `null` quand il est absent ou non visible.
   */
  commentaire: string | null
}

export interface Reversement {
  id: string
  beneficiaireNom: string
  beneficiaireNumero: string
  montant: number
  date: string
}

export interface Cagnotte {
  id: string            // = reference
  titre: string
  type: TypeCagnotte
  statut: StatutCagnotte
  montantCollecte: number
  nombreParticipants: number
  nombreInscrits: number
  dateCreation: string
  role: RoleUtilisateur
  dateFin?: string
  montantCible?: number
  montantParCycle?: number
  montantAvecFrais?: number
  periodicite?: Periodicite
  intervalle: number
  jourSemaine?: string
  jourMois?: number
  numeroRetraitMasque?: string
  rotationTerminee: boolean
  penaliteActive: boolean
  penaliteMontant?: number
  penaliteCourante: number
  reversementAuto: boolean
  prochaineDate?: string
  // Visibilité : privée (défaut) ou publique (crowdfunding modéré).
  visibilite: Visibilite
  // Statut de modération (cagnottes publiques) ; « non_requis » si privée.
  statutValidation: StatutValidation
  // Description / histoire de la cagnotte (surtout pour les publiques).
  description?: string
  // Nom du créateur — renseigné uniquement pour les cartes publiques (Explorer).
  createur?: string
}

// Vrai si la cagnotte est publique (crowdfunding ouvert à tous) — miroir getter Dart estPublique.
export function estPublique(c: Cagnotte): boolean {
  return c.visibilite === 'public'
}

// Vrai si publique mais pas encore approuvée (affiche un badge de statut) — miroir getter Dart enModeration.
export function enModeration(c: Cagnotte): boolean {
  return c.visibilite === 'public' && c.statutValidation !== 'approuvee'
}

export interface CagnotteDetail extends Cagnotte {
  participants: Participant[]
  historique: Paiement[]
  sorties: Reversement[]
  prochainBeneficiaire?: { nom: string; prenom: string; estMoi: boolean; ordrePassage: number }
}

// ── Mapping wire → applicatif ─────────────────────────────────────────────────

function statutPaiementFromWire(v?: string | null): StatutPaiement {
  if (v === 'paye') return 'paye'
  if (v === 'en_retard') return 'en_retard'
  return 'en_attente'
}

function participantFromRaw(r: RawParticipant): Participant {
  const prenom = r.prenom ?? ''
  const nom    = r.nom ?? ''
  return {
    id:                  r.id,
    nom,
    prenom,
    initiales:           `${prenom[0] ?? ''}${nom[0] ?? ''}`.toUpperCase(),
    nomComplet:          `${prenom} ${nom}`.trim(),
    numeroMasque:        r.numero_masque ?? '',
    statutPaiement:      statutPaiementFromWire(r.statut_paiement),
    montantPaye:         r.montant_paye ?? 0,
    dateDernierPaiement: r.date_dernier_paiement ?? undefined,
    operateur:           r.operateur ?? '',
    estMoi:              r.is_me ?? false,
    ordrePassage:        r.ordre_passage ?? 0,
    numeroRetraitMasque: r.numero_retrait_masque ?? undefined,
    estCompteLight:      r.est_compte_light ?? false,
    montantRecu:         r.montant_recu_reversement ?? undefined,
  }
}

function paiementFromRaw(r: RawPaiement): Paiement {
  return {
    id:             r.id,
    participantId:  r.participant_id ?? '',
    participantNom: r.participant_nom ?? '',
    montant:        r.montant,
    date:           r.date,
    commentaire:    r.commentaire ?? null,
  }
}

function reversementFromRaw(r: RawReversement): Reversement {
  return {
    id:                 r.id,
    beneficiaireNom:    r.beneficiaire_nom ?? 'Inconnu',
    beneficiaireNumero: r.beneficiaire_numero ?? '',
    montant:            r.montant,
    date:               r.date,
  }
}

function fromRaw(r: RawCagnotte): Cagnotte {
  return {
    id:                 r.reference,
    titre:              r.titre,
    type:               r.type === 'tontine_periodique' ? 'tontine' : 'cotisation',
    statut:             r.statut as StatutCagnotte,
    montantCollecte:    r.montant_collecte,
    nombreParticipants: r.nombre_participants,
    nombreInscrits:     r.nombre_inscrits,
    dateCreation:       r.date_creation,
    role:               r.role_utilisateur,
    dateFin:            r.date_fin ?? undefined,
    montantCible:       r.montant_cible ?? undefined,
    montantParCycle:    r.montant_par_cycle ?? undefined,
    montantAvecFrais:   r.montant_avec_frais ?? undefined,
    periodicite:        r.periodicite ?? undefined,
    intervalle:         r.intervalle ?? 1,
    jourSemaine:        r.jour_semaine ?? undefined,
    jourMois:           r.jour_mois ?? undefined,
    numeroRetraitMasque: r.numero_retrait_masque ?? undefined,
    rotationTerminee:   r.rotation_terminee ?? false,
    penaliteActive:     r.penalite_active ?? true,
    penaliteMontant:    r.penalite_montant ?? undefined,
    penaliteCourante:   r.penalite_courante ?? 0,
    reversementAuto:    r.reversement_auto ?? false,
    prochaineDate:      r.prochain_retrait ?? undefined,
    visibilite:         visibiliteFromWire(r.visibilite),
    statutValidation:   statutValidationFromWire(r.statut_validation),
    description:        r.description ?? undefined,
    createur:           r.createur ?? undefined,
  }
}

/**
 * Parse une carte PUBLIQUE (forme allégée de /api/public/cagnottes).
 * Champs absents (type/statut/role…) → valeurs par défaut cohérentes :
 * une cagnotte publique est toujours ouverte, active et approuvée.
 * Miroir de _publiqueFromJson (cagnottes_repository.dart).
 */
function publiqueFromRaw(r: RawCagnotte): Cagnotte {
  return {
    id:                 r.reference,
    titre:              r.titre ?? '',
    type:               'cotisation',
    statut:             'active',
    montantCollecte:    r.montant_collecte ?? 0,
    nombreParticipants: 0,
    nombreInscrits:     r.nombre_inscrits ?? 0,
    dateCreation:       r.date_creation ?? new Date().toISOString(),
    role:               'cotiseur',
    dateFin:            r.date_fin ?? undefined,
    montantCible:       r.montant_cible ?? undefined,
    intervalle:         1,
    rotationTerminee:   false,
    penaliteActive:     false,
    penaliteCourante:   0,
    reversementAuto:    false,
    description:        r.description ?? undefined,
    createur:           r.createur ?? undefined,
    visibilite:         'public',
    statutValidation:   'approuvee',
  }
}

// ── Appels API ────────────────────────────────────────────────────────────────

export async function listerMesCagnottes(): Promise<Cagnotte[]> {
  const data = await api.get<{ data: RawCagnotte[] }>('/api/mobile/cagnottes')
  return (data.data ?? []).map(fromRaw)
}

export async function chargerCagnotte(id: string): Promise<CagnotteDetail | null> {
  try {
    // participants, historique, sorties sont des clés siblings de cagnotte dans la réponse
    // (pas imbriquées dans l'objet cagnotte) — voir cagnottes_repository.dart l.139-144
    const data = await api.get<{
      cagnotte:     RawCagnotte
      participants?: RawParticipant[]
      historique?:  RawPaiement[]
      sorties?:     RawReversement[]
    }>(`/api/mobile/cagnottes/${id}`)

    const raw   = data.cagnotte
    const benef = raw.prochain_beneficiaire

    return {
      ...fromRaw(raw),
      participants: (data.participants ?? []).map(participantFromRaw),
      historique:   (data.historique   ?? []).map(paiementFromRaw),
      sorties:      (data.sorties      ?? []).map(reversementFromRaw),
      prochainBeneficiaire: benef
        ? { nom: benef.nom ?? '', prenom: benef.prenom ?? '', estMoi: benef.is_me ?? false, ordrePassage: benef.ordre ?? 0 }
        : undefined,
    }
  } catch {
    return null
  }
}

export async function rejoindre(reference: string): Promise<void> {
  await api.post(`/api/mobile/cagnottes/${reference}/rejoindre`, {})
}

export async function genererReference(): Promise<string> {
  const data = await api.get<{ reference: string }>('/api/mobile/cagnottes/generate-reference')
  return data.reference
}

/**
 * Vérifie qu'un numéro porte bien un compte Mobile Money actif, et renvoie le
 * nom de son titulaire.
 *
 * `titulaire` n'est renseigné que pour un compte Airtel vérifié : null pour
 * Moov, pour un numéro sans compte, et si le service est indisponible.
 */
export async function verifierNumeroRetrait(numero9digits: string): Promise<{
  /**
   * La décision du serveur. C'est le seul champ sur lequel se décider : le
   * serveur exige que l'opérateur sache DÉCAISSER et que le compte soit
   * vérifié. Absent si le serveur est antérieur au 2026-12-07.
   */
  accepte?: boolean
  /** Pourquoi c'est refusé : payout_indisponible, operateur_inconnu, sans_compte, verification_indisponible. */
  motif?: string | null
  operateur: string
  kyc_ok?: boolean
  titulaire?: string | null
  message?: string
}> {
  return api.post<{
    accepte?: boolean
    motif?: string | null
    operateur: string
    kyc_ok?: boolean
    titulaire?: string | null
    message?: string
  }>(
    '/api/mobile/kyc/verifier-numero',
    { numero: numero9digits },
  )
}

export interface CreerCagnottePayload {
  type: 'tontine_periodique' | 'cagnotte_ouverte'
  titre: string
  numero_retrait: string
  reference: string
  // tontine
  montant_par_cycle?: number
  periodicite?: string
  intervalle?: number
  nombre_participants?: number
  jour_semaine?: string
  jour_mois?: number
  penalite_active?: boolean
  penalite_montant?: number
  penalite_frequence?: string
  // cotisation
  montant_cible?: number
  date_fin?: string
  reversement_auto?: boolean
  reversement_auto_frequence_mois?: number
  // Visibilité : publique réservée aux cagnottes ouvertes (tontine = toujours privée).
  visibilite?: VisibiliteWire
  description?: string
}

export async function creerCagnotte(payload: CreerCagnottePayload): Promise<Cagnotte> {
  const data = await api.post<{ cagnotte: RawCagnotte }>('/api/mobile/cagnottes', payload)
  return fromRaw(data.cagnotte)
}

// ── Cagnottes publiques (Explorer / détail public) ─────────────────────────────

/**
 * Liste les cagnottes PUBLIQUES approuvées (page Explorer / « Découvrir »).
 * GET /api/public/cagnottes?limit&offset&tri — réponse allégée { data: RawCagnotte[] }.
 * Miroir de CagnottesRepository.listerPubliques (Flutter).
 */
export async function listerCagnottesPubliques(
  opts: { limit?: number; offset?: number; tri?: string } = {},
): Promise<Cagnotte[]> {
  const limit  = opts.limit  ?? 20
  const offset = opts.offset ?? 0
  const tri    = opts.tri    ?? 'recentes'
  const data = await api.get<{ data: RawCagnotte[] }>(
    `/api/public/cagnottes?limit=${limit}&offset=${offset}&tri=${tri}`,
  )
  return (data.data ?? []).map(publiqueFromRaw)
}

/**
 * Détail PUBLIC d'une cagnotte (page « Contribuer » / partage).
 * GET /api/public/cagnottes/:ref — { cagnotte: RawCagnotte } (forme allégée).
 * Miroir de CagnottesRepository.chargerPublique (Flutter). Retourne null si 404.
 */
export async function chargerCagnottePublique(reference: string): Promise<Cagnotte | null> {
  try {
    const data = await api.get<{ cagnotte?: RawCagnotte } & RawCagnotte>(
      `/api/public/cagnottes/${reference}`,
    )
    const raw: RawCagnotte = data.cagnotte ?? data
    if (!raw || !raw.reference) return null
    return publiqueFromRaw(raw)
  } catch {
    return null
  }
}

export interface CotisationResult {
  transId: string
  statut: string
  montantNet: number
  frais: number
  montantBrut: number
  message?: string
}

/**
 * Lance une cotisation.
 *
 * `commentaire` est facultatif (140 caracteres max cote backend) : le cotisant
 * peut y preciser une particularite de son don ou indiquer qu'il cotise pour
 * quelqu'un d'autre. Une saisie vide n'est pas envoyee, pour que le backend
 * enregistre NULL plutot qu'une chaine vide.
 */
export async function cotiser(
  cagnotteReference: string,
  montant: number,
  commentaire?: string,
): Promise<CotisationResult> {
  const commentaireNettoye = commentaire?.trim()
  const data = await api.post<{
    trans_id: string; statut: string; montant_net: number
    frais: number; montant_brut: number; message?: string
  }>('/api/mobile/cotisations', {
    cagnotte_reference: cagnotteReference,
    montant,
    // Canal d'origine : tondo-web tape le meme endpoint que l'app, sans ce
    // champ les cotisations web seraient comptees comme des cotisations app.
    canal: 'web',
    ...(commentaireNettoye ? { commentaire: commentaireNettoye } : {}),
  })
  return {
    transId: data.trans_id,
    statut: data.statut,
    montantNet: data.montant_net,
    frais: data.frais,
    montantBrut: data.montant_brut,
    message: data.message,
  }
}

export async function verifierStatutCotisation(transId: string): Promise<string> {
  const data = await api.get<{ statut: string }>(`/api/mobile/cotisations/${transId}/status`)
  return data.statut ?? 'initie'
}

export async function reverser(
  cagnotteId: string,
  montant: number,
  opts: { participantId?: string; numeroBeneficiaire?: string; marchandId?: string },
): Promise<void> {
  const body: Record<string, unknown> = { cagnotte_reference: cagnotteId, montant }
  // Les trois destinations s'excluent, et le serveur refuse une requête qui
  // n'en porte aucune. L'enseigne passe en premier : quand elle est choisie,
  // c'est le numéro de SA fiche qui encaisse, jamais un numéro saisi.
  if (opts.marchandId) body.marchand_id = opts.marchandId
  else if (opts.participantId) body.participant_id = opts.participantId
  else if (opts.numeroBeneficiaire) body.numero_beneficiaire = opts.numeroBeneficiaire
  await api.post('/api/mobile/reversements', body)
}

export async function demarrerTontine(cagnotteId: string): Promise<void> {
  await api.post(`/api/mobile/cagnottes/${cagnotteId}/demarrer`, {})
}

export interface LookupResult {
  trouve: boolean
  id?: string
  nom?: string
  prenom?: string
  telephone?: string
  operateur?: string
  estCompteLight?: boolean
}

export async function rechercherParticipant(numero: string): Promise<LookupResult> {
  try {
    const data = await api.get<{
      trouve?: boolean; id?: string; nom?: string; prenom?: string
      telephone?: string; operateur?: string; est_compte_light?: boolean
    }>(`/api/mobile/users/lookup?numero=${encodeURIComponent(numero)}`)
    return {
      trouve: data.trouve ?? !!data.id,
      id: data.id,
      nom: data.nom,
      prenom: data.prenom,
      telephone: data.telephone,
      operateur: data.operateur,
      estCompteLight: data.est_compte_light,
    }
  } catch {
    return { trouve: false }
  }
}

export async function ajouterParticipant(
  cagnotteId: string,
  opts: { numero: string; nom?: string; prenom?: string; estCompteLight?: boolean },
): Promise<Participant> {
  const body: Record<string, unknown> = { numero: opts.numero, est_compte_light: opts.estCompteLight ?? false }
  if (opts.nom) body.nom = opts.nom
  if (opts.prenom) body.prenom = opts.prenom
  const data = await api.post<{ participant: RawParticipant }>(`/api/mobile/cagnottes/${cagnotteId}/participants`, body)
  return participantFromRaw(data.participant)
}

export interface InfoCagnottePublique {
  titre: string
  type: TypeCagnotte
  statut: StatutCagnotte
  nombreParticipants: number
  nombreInscrits: number
  montantCollecte: number
  montantParCycle?: number
  montantCible?: number
  createur?: string
  description?: string
}

// Endpoint public — pas de token requis. Utilisé par InvitationPage et DetailCagnottePage (non connecté).
// Route backend suggérée : GET /api/public/cagnottes/:ref
export async function chargerInfoCagnottePublique(ref: string): Promise<InfoCagnottePublique | null> {
  const BASE = import.meta.env.VITE_API_URL ?? 'http://51.44.254.213'
  try {
    const resp = await fetch(`${BASE}/api/public/cagnottes/${ref}`, {
      headers: { Accept: 'application/json' },
    })
    if (!resp.ok) return null
    const data = await resp.json() as { cagnotte?: RawCagnotte } & RawCagnotte
    const raw: RawCagnotte = (data.cagnotte ?? data)
    return {
      titre:              raw.titre,
      type:               raw.type === 'tontine_periodique' ? 'tontine' : 'cotisation',
      statut:             raw.statut as StatutCagnotte,
      nombreParticipants: raw.nombre_participants ?? 0,
      nombreInscrits:     raw.nombre_inscrits ?? 0,
      montantCollecte:    raw.montant_collecte ?? 0,
      montantParCycle:    raw.montant_par_cycle ?? undefined,
      montantCible:       raw.montant_cible ?? undefined,
      createur:           raw.createur ?? undefined,
      description:        raw.description ?? undefined,
    }
  } catch {
    return null
  }
}

// ── Modification encadrée d'un paramètre de collecte ─────────────────────────
//
// Amendement à RÈGLE 3 (Daniel, 2026-12-07) : le numéro de retrait se change,
// mais sous OTP de l'organisateur et après un délai pendant lequel il peut
// annuler — et pendant lequel le RETRAIT AUTOMATIQUE est suspendu.
//
// Miroir exact de `mobile/lib/features/cagnottes/domain/modification_cagnotte.dart`
// et de `ModificationsCagnotteController`. Les numéros arrivent **déjà masqués**
// du serveur : le clair ne traverse jamais l'API.

/** Le paramètre visé. Un seul est ouvert pour le moment. */
export type ChampModifiable = 'numero_retrait'

/** Une demande en cours, telle que le serveur la décrit. */
export interface ModificationCagnotte {
  id: string
  champ: string
  /** La valeur demandée, masquée par le serveur. */
  valeurMasquee: string
  /** Celle qu'elle remplacera, masquée. `null` si la collecte n'en avait pas. */
  precedenteMasquee: string | null
  /** À partir de quand la valeur s'applique. */
  effectifLe: Date
  /** `en_attente` · `appliquee` · `annulee` */
  statut: string
  /** L'organisateur peut encore renoncer. */
  annulable: boolean
  /** Le reversement automatique ne part pas tant que c'est vrai. */
  retraitAutoSuspendu: boolean
}

/** L'état du dispositif pour une collecte donnée. */
export interface EtatModification {
  /** Le dispositif est allumé côté serveur (drapeau par projet). */
  possible: boolean
  /** Délai annoncé à l'organisateur avant qu'il ne confirme. */
  delaiHeures: number
  /** La demande en cours, s'il y en a une. */
  enCours: ModificationCagnotte | null
}

interface RawModification {
  id: string
  champ?: string
  valeur_masquee?: string
  precedente_masquee?: string | null
  effectif_le: string
  statut?: string
  annulable?: boolean
  retrait_auto_suspendu?: boolean
}

function mapModification(raw: RawModification): ModificationCagnotte {
  return {
    id: raw.id,
    champ: raw.champ ?? 'numero_retrait',
    valeurMasquee: raw.valeur_masquee ?? '',
    precedenteMasquee: raw.precedente_masquee ?? null,
    effectifLe: new Date(raw.effectif_le),
    statut: raw.statut ?? 'en_attente',
    annulable: raw.annulable ?? false,
    retraitAutoSuspendu: raw.retrait_auto_suspendu ?? false,
  }
}

/**
 * Temps restant avant l'effet, formulé pour un bandeau.
 *
 * On s'arrête à l'heure près : annoncer « 47 h 38 min » donnerait une précision
 * que le planificateur (toutes les 15 minutes) ne tient pas.
 */
export function restantLisible(effectifLe: Date): string {
  const ms = effectifLe.getTime() - Date.now()
  if (ms <= 0) return 'imminent'
  const heures = Math.floor(ms / 3_600_000)
  if (heures >= 1) return `dans ${heures} h`
  return `dans ${Math.max(1, Math.floor(ms / 60_000))} min`
}

/**
 * GET /api/mobile/cagnottes/:ref/modifications
 *
 * Un échec ou un 404 rend un état fermé : mieux vaut ne rien proposer que
 * proposer une action que le serveur refusera.
 */
export async function chargerModification(reference: string): Promise<EtatModification> {
  try {
    const data = await api.get<{
      modification_possible?: boolean
      delai_heures?: number
      modification?: RawModification | null
    }>(`/api/mobile/cagnottes/${reference}/modifications`)
    return {
      possible: data.modification_possible ?? false,
      delaiHeures: data.delai_heures ?? 48,
      enCours: data.modification ? mapModification(data.modification) : null,
    }
  } catch {
    return { possible: false, delaiHeures: 48, enCours: null }
  }
}

/** Les issues possibles d'une demande, dérivées du `code` du serveur. */
export type IssueModification =
  | 'otp_requis'
  | 'enregistree'
  | 'deja_en_attente'
  | 'refusee'
  | 'indisponible'

export interface ResultatModification {
  issue: IssueModification
  /** Message rédigé par le serveur, affichable en l'état. */
  message: string
  /** Où le code a été envoyé, masqué. Renseigné pour `otp_requis`. */
  numeroMasque?: string
  /**
   * Code en clair, UNIQUEMENT quand le serveur tourne sur le pilote OTP `dev`.
   * Absent partout ailleurs — ne jamais l'afficher sans le vérifier.
   */
  codeDev?: string
  modification?: ModificationCagnotte
}

/**
 * POST /api/mobile/cagnottes/:ref/modifications
 *
 * Deux temps dans un seul appel : sans `codeOtp` le serveur vérifie tout, envoie
 * un SMS et répond 428 ; avec le code il enregistre la demande.
 *
 * Contrairement à l'app mobile, `ApiError` porte ici le message du serveur. On
 * s'appuie donc sur le statut HTTP pour l'issue et sur le message pour le texte.
 */
export async function demanderModification(
  reference: string,
  payload: { champ: ChampModifiable; valeur: string; codeOtp?: string },
): Promise<ResultatModification> {
  try {
    const data = await api.post<{
      code?: string
      message?: string
      numero_masque?: string
      code_dev?: string
      modification?: RawModification | null
    }>(`/api/mobile/cagnottes/${reference}/modifications`, {
      champ: payload.champ,
      valeur: payload.valeur,
      ...(payload.codeOtp ? { code_otp: payload.codeOtp } : {}),
    })
    return {
      issue: 'enregistree',
      message: data.message ?? 'Modification enregistrée.',
      modification: data.modification ? mapModification(data.modification) : undefined,
    }
  } catch (e) {
    const err = e as ApiError
    // 428 est propre à l'étape OTP, 409 à une demande déjà en cours, 403 au
    // dispositif éteint. Le reste (422 surtout) est un refus dont seul le
    // message compte : numéro inchangé, sans compte Mobile Money, code faux.
    //
    // Le corps du 428 porte `numero_masque` et `code_dev`, mais `ApiError` ne
    // retient que le message : le destinataire masqué est donc perdu ici, et
    // l'écran dit simplement « un code vous a été envoyé ». Pas de champ
    // inventé qui resterait vide.
    const status = err?.status ?? 0
    if (status === 428) {
      return { issue: 'otp_requis', message: err.message }
    }
    if (status === 409) {
      return { issue: 'deja_en_attente', message: err.message }
    }
    if (status === 403) {
      return { issue: 'indisponible', message: err.message }
    }
    return { issue: 'refusee', message: err?.message ?? 'Demande refusée.' }
  }
}

/**
 * DELETE /api/mobile/modifications/:id
 *
 * Rend `false` quand le serveur refuse — la demande a pu être appliquée
 * entre-temps. L'appelant relit plutôt que d'insister.
 */
export async function annulerModification(id: string): Promise<boolean> {
  try {
    await api.delete(`/api/mobile/modifications/${id}`)
    return true
  } catch {
    return false
  }
}
