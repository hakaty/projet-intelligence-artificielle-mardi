import type {
  CountOutWithExtras,
  HealthOut,
  JobOut,
  JobOutWithExtras,
  Passage,
  RagAskOutWithExtras,
  RagDocumentOut,
  ServiceStatusOut,
  UserOut,
  UserOutWithExtras,
} from '@/api/types'

/**
 * Données simulées, au même format que `schemas.py`, reprises de
 * `docs/maquette/sources/*.dc.html`. Mots de passe de démo : usage interne au mock
 * uniquement, jamais affichés à l'écran ni dans la console.
 */

export interface MockAccount {
  user: UserOut
  password: string
  token: string
}

export const MOCK_ACCOUNTS: MockAccount[] = [
  { user: { id: 101, email: 'admin@demo.local', role: 'admin' }, password: 'demo-admin-2026', token: 'mock-token-admin' },
  { user: { id: 102, email: 'user@demo.local', role: 'user' }, password: 'demo-user-2026', token: 'mock-token-user' },
]

export const MOCK_HEALTH: HealthOut = { status: 'ok', version: '0.1.0-mock' }

export const MOCK_USERS: UserOut[] = MOCK_ACCOUNTS.map((account) => account.user)

/**
 * Jeu « Comptes » (F07), repris de `AdminComptes.dc.html` : le compte admin de démo
 * (id 101, même id que `MOCK_ACCOUNTS`) est inclus pour pouvoir tester les protections
 * « propre compte » en se connectant avec `admin@demo.local`. Deux administrateurs
 * (101 et 203) : aucun n'est donc « le dernier admin » dans ce jeu par défaut.
 */
export const MOCK_ADMIN_USERS: UserOutWithExtras[] = [
  {
    id: 101,
    email: 'admin@demo.local',
    role: 'admin',
    name: 'Admin Démo',
    active: true,
    created_at: '2026-01-10T09:00:00Z',
    last_login_at: '2026-10-27T15:30:00Z',
    analyses_count: 9,
  },
  {
    id: 201,
    email: 'hajar@commune-casa.ma',
    role: 'user',
    name: 'Hajar El Alaoui',
    active: true,
    created_at: '2026-02-03T09:00:00Z',
    last_login_at: '2026-10-27T14:05:00Z',
    analyses_count: 42,
  },
  {
    id: 202,
    email: 'malak@projet-s2.ma',
    role: 'user',
    name: 'Malak Azelim',
    active: true,
    created_at: '2026-02-03T09:00:00Z',
    last_login_at: '2026-10-26T18:12:00Z',
    analyses_count: 17,
  },
  {
    id: 203,
    email: 'adam@projet-s2.ma',
    role: 'admin',
    name: 'Adam Chraibi',
    active: true,
    created_at: '2026-02-03T09:00:00Z',
    last_login_at: '2026-10-25T10:02:00Z',
    analyses_count: 4,
  },
  {
    id: 204,
    email: 'stage@commune-rabat.ma',
    role: 'user',
    name: 'Stagiaire mairie',
    active: false,
    created_at: '2026-09-15T09:00:00Z',
    last_login_at: '2026-10-02T09:40:00Z',
    analyses_count: 0,
  },
  {
    id: 205,
    email: 'nadia@commune-tanger.ma',
    role: 'user',
    name: 'Nadia Bennani',
    active: true,
    created_at: '2026-03-11T09:00:00Z',
    last_login_at: '2026-10-21T11:20:00Z',
    analyses_count: 6,
  },
  {
    id: 206,
    email: 'youssef@projet-s2.ma',
    role: 'user',
    name: 'Youssef Hakati',
    active: true,
    created_at: '2026-01-10T09:00:00Z',
    last_login_at: '2026-10-27T15:30:00Z',
    analyses_count: 9,
  },
  {
    id: 207,
    email: 'karim@commune-fes.ma',
    role: 'user',
    name: 'Karim Ouazzani',
    active: true,
    created_at: '2026-04-02T09:00:00Z',
    last_login_at: '2026-10-19T08:55:00Z',
    analyses_count: 3,
  },
  {
    id: 208,
    email: 'sara@commune-marrakech.ma',
    role: 'user',
    name: 'Sara Idrissi',
    active: true,
    created_at: '2026-04-20T09:00:00Z',
    last_login_at: '2026-10-22T13:10:00Z',
    analyses_count: 21,
  },
  {
    id: 209,
    email: 'omar@commune-agadir.ma',
    role: 'user',
    name: 'Omar Benjelloun',
    active: false,
    created_at: '2026-05-05T09:00:00Z',
    last_login_at: '2026-09-28T09:15:00Z',
    analyses_count: 1,
  },
  {
    id: 210,
    email: 'imane@commune-oujda.ma',
    role: 'user',
    name: 'Imane Chafik',
    active: true,
    created_at: '2026-05-18T09:00:00Z',
    last_login_at: '2026-10-20T16:40:00Z',
    analyses_count: 8,
  },
  {
    id: 211,
    email: 'reda@commune-kenitra.ma',
    role: 'user',
    name: 'Reda Amrani',
    active: true,
    created_at: '2026-06-01T09:00:00Z',
    last_login_at: '2026-10-15T10:05:00Z',
    analyses_count: 2,
  },
  {
    id: 212,
    email: 'lamia@commune-tetouan.ma',
    role: 'user',
    name: 'Lamia Fassi',
    active: true,
    created_at: '2026-06-20T09:00:00Z',
    last_login_at: '2026-10-24T12:00:00Z',
    analyses_count: 5,
  },
]

/** Jeu « Corpus RAG » (F07), repris de `AdminCorpus.dc.html`. */
export const MOCK_RAG_DOCUMENTS: RagDocumentOut[] = [
  {
    id: 'doc-loi-52-05',
    title: 'Loi 52-05 portant Code de la route',
    source: 'narsa.ma · modifiée par la loi 116-14',
    passages: 612,
    added_at: '2026-10-18T00:00:00Z',
    status: 'indexe',
  },
  {
    id: 'doc-decret-2-10-420',
    title: 'Décret 2-10-420 · règles de circulation',
    source: 'Ministère du Transport',
    passages: 284,
    added_at: '2026-10-18T00:00:00Z',
    status: 'indexe',
  },
  {
    id: 'doc-guide-securite',
    title: 'Guide de sécurité routière',
    source: 'narsa.ma',
    passages: 146,
    added_at: '2026-10-21T00:00:00Z',
    status: 'indexe',
  },
  {
    id: 'doc-decret-categories',
    title: 'Décret · catégories de véhicules (scanné)',
    source: 'Ministère du Transport',
    passages: null,
    added_at: '2026-10-27T00:00:00Z',
    status: 'erreur',
  },
  {
    id: 'doc-arrete-pl',
    title: 'Arrêté poids lourds · Casablanca',
    source: 'Ajout manuel',
    passages: null,
    added_at: new Date().toISOString(),
    status: 'a_indexer',
  },
]

/**
 * Jeu « Supervision » (F08), repris de `AdminSupervision.dc.html` : les 4 cartes autres
 * que l'API (vérifiée en réel via `GET /health`, voir `src/api/admin.ts`).
 */
export const MOCK_SERVICE_STATUSES: ServiceStatusOut[] = [
  { id: 'model', name: 'Modèle', state: 'ok', detail: 'YOLO26n · v3 · OpenVINO · chargé', checked_at: new Date().toISOString() },
  { id: 'llm', name: 'Service LLM', state: 'ok', detail: 'Mistral AI · repli Ollama prêt', checked_at: new Date().toISOString() },
  { id: '511ny', name: 'API 511NY', state: 'degrade', detail: 'Quota 40 % · 4 appels/min sur 10 · cache 1 h', checked_at: new Date().toISOString() },
  { id: 'purge', name: 'Purge 24 h', state: 'ok', detail: 'il y a 18 min · 6 médias supprimés', checked_at: new Date().toISOString() },
]

/** Jobs par heure (mock), repris de `AdminSupervision.dc.html` : utilisé quand aucun job
 * de l'historique ne porte `created_at` (voir `src/lib/supervision.ts`). */
export const MOCK_JOBS_PER_HOUR = [3, 5, 4, 7, 11, 9, 13, 10, 7, 5, 8, 12].map((ok, i) => ({
  hour: `${String(i + 4).padStart(2, '0')}h`,
  ok,
  ko: [1, 1, 1, 0, 1, 0, 2, 0, 1, 0, 1, 0][i],
}))

/** Registre MLflow (lecture seule) : valeurs réelles de la comparaison des modèles,
 * voir `ml/rapport/chapitre_membre1.md` section 3. Aucune route ne les expose encore :
 * « — » tant que le mode mock n'est pas forcé (voir `docs/integration-front.md`). */
export const MOCK_MODEL_REGISTRY = [
  { name: 'YOLO26n', status: 'Production' as const, map50: 0.644, error: '1,9 %', fps: 10.9 },
  { name: 'YOLO11n', status: 'Archivé' as const, map50: 0.596, error: '1,9 %', fps: 11.1 },
  { name: 'YOLOv8n', status: 'Archivé' as const, map50: 0.584, error: '3,7 %', fps: 10.9 },
]

/** Journaux d'erreurs (mock) : route `GET /v1/admin/logs` proposée, voir
 * `docs/integration-front.md`. */
export const MOCK_ERROR_LOGS = [
  { time: '15:31:08', level: 'ERROR' as const, endpoint: 'POST /v1/count/video', message: '500 · vidéo corrompue, image 876 illisible (job 9c21)' },
  { time: '15:12:44', level: 'WARN' as const, endpoint: 'POST /v1/count/video', message: '413 · fichier de 74 Mo refusé (max 50 Mo)' },
  { time: '14:58:02', level: 'WARN' as const, endpoint: 'GET /v1/admin/users', message: '403 · accès admin refusé (rôle USER)' },
  { time: '14:40:19', level: 'INFO' as const, endpoint: 'POST /auth/token', message: '429 · limite de débit atteinte (slowapi)' },
  { time: '14:05:51', level: 'ERROR' as const, endpoint: 'POST /v1/cameras/R11_017/capture', message: 'flux 511NY injoignable après 3 essais' },
]

function countOut(
  total: number,
  byClass: Record<string, number>,
  byDirection: Record<string, number>,
): CountOutWithExtras {
  return { total, by_class: byClass, by_direction: byDirection }
}

/**
 * Répartition « Passages par tranche de 10 s » de `Resultats.dc.html` (15, 18, 22, 16,
 * 14, 19, 24, 20, 17, 11 → somme 176) : on fabrique des passages individuels dont les
 * horodatages tombent dans chaque tranche, pour le graphique recharts.
 */
function buildMockPassages(): Passage[] {
  const perBucket = [15, 18, 22, 16, 14, 19, 24, 20, 17, 11]
  const labels = ['car', 'car', 'car', 'motorcycle', 'bus', 'truck'] as const
  const passages: Passage[] = []
  let id = 0
  perBucket.forEach((count, bucket) => {
    for (let i = 0; i < count; i += 1) {
      const t_s = bucket * 10 + (i / count) * 10
      passages.push({
        t_s: Math.round(t_s * 10) / 10,
        label: labels[id % labels.length],
        direction: id % 2 === 0 ? 'in' : 'out',
      })
      id += 1
    }
  })
  return passages
}

/** Jeu « complet » (F04) : mêmes chiffres que `Resultats.png`, avec tous les champs optionnels. */
export const MOCK_RESULT_COMPLET: CountOutWithExtras = {
  total: 176,
  by_class: { car: 128, motorcycle: 31, bus: 6, truck: 11 },
  by_direction: { in: 97, out: 79 },
  by_class_direction: {
    car: { in: 70, out: 58 },
    motorcycle: { in: 17, out: 14 },
    bus: { in: 4, out: 2 },
    truck: { in: 6, out: 5 },
  },
  passages: buildMockPassages(),
  duration_s: 94,
  processing_s: 41,
  annotated_video_url: '/mock/annotated-sample.mp4',
  speed_kmh: { car: 41, motorcycle: 38, bus: 30, truck: 33 },
}

/** Reprend les lignes de `Historique.dc.html` (dates, fichiers, statuts, total). */
export const MOCK_JOBS: JobOut[] = [
  {
    job_id: 'mock-job-rond-point-hassan2',
    status: 'done',
    progress: 1,
    error: null,
    result: countOut(7, { car: 5, motorcycle: 1, bus: 0, truck: 1 }, { in: 4, out: 3 }),
  },
  {
    job_id: 'mock-job-carrefour-maarif',
    status: 'done',
    progress: 1,
    error: null,
    result: countOut(176, { car: 132, motorcycle: 28, bus: 6, truck: 10 }, { in: 91, out: 85 }),
  },
  {
    job_id: 'mock-job-i495-48th',
    status: 'done',
    progress: 1,
    error: null,
    result: countOut(312, { car: 240, motorcycle: 22, bus: 14, truck: 36 }, { in: 160, out: 152 }),
  },
  {
    job_id: 'mock-job-bd-zerktouni',
    status: 'done',
    progress: 1,
    error: null,
    result: countOut(96, { car: 70, motorcycle: 18, bus: 3, truck: 5 }, { in: 50, out: 46 }),
  },
  {
    job_id: 'mock-job-autoroute-a1',
    status: 'failed',
    progress: 0.4,
    error: 'Vidéo illisible : codec non supporté',
    result: null,
  },
  // Jeu « complet » (F04) : mêmes chiffres que `mock-job-carrefour-maarif` (jeu « actuel »,
  // CountOut seul) mais avec tous les champs optionnels — sélecteur de dev sur /resultats.
  {
    job_id: 'mock-job-complet-demo',
    status: 'done',
    progress: 1,
    error: null,
    result: MOCK_RESULT_COMPLET,
  },
]

/** Métadonnées de présentation (nom de fichier, seuil, date) des jobs de démonstration
 * ci-dessus : ce ne sont pas des champs de `JobOut`, voir `src/lib/job-meta.ts`. */
export const MOCK_JOB_META: Record<string, { fileName: string; confidence: number; createdAt: string }> = {
  'mock-job-rond-point-hassan2': { fileName: 'rond_point_hassan2.mp4', confidence: 0.4, createdAt: '2026-10-20T09:12:00Z' },
  'mock-job-carrefour-maarif': { fileName: 'carrefour_maarif.mp4', confidence: 0.4, createdAt: '2026-10-27T14:05:00Z' },
  'mock-job-i495-48th': { fileName: 'i495_48th.mp4', confidence: 0.4, createdAt: '2026-10-18T08:30:00Z' },
  'mock-job-bd-zerktouni': { fileName: 'bd_zerktouni.mp4', confidence: 0.4, createdAt: '2026-10-26T11:40:00Z' },
  'mock-job-complet-demo': { fileName: 'carrefour_maarif.mp4', confidence: 0.4, createdAt: '2026-10-27T14:05:00Z' },
}

/** Le job le plus récent à l'état `done`, utilisé par le lien « Résultats » de la barre latérale. */
export function latestCompletedMockJob(): JobOut | undefined {
  return MOCK_JOBS.find((job) => job.status === 'done')
}

/**
 * Jeu « complet » de l'Historique (F05) : les 7 lignes exactes de `Historique.dc.html`
 * puis des entrées générées pour atteindre les totaux de la maquette (42 analyses,
 * 27 vidéos/6 images/9 caméras, 38 terminées). Signalé par le bandeau « Données simulées ».
 */
function historyItem(
  jobId: string,
  createdAt: string,
  fileName: string,
  kind: 'video' | 'image' | 'camera',
  status: 'done' | 'failed' | 'running',
  total: number | null,
  mediaPurged = false,
): JobOutWithExtras {
  const byClass: Record<string, number> =
    total === null
      ? {}
      : {
          car: Math.round(total * 0.73),
          motorcycle: Math.round(total * 0.18),
          bus: Math.round(total * 0.03),
          truck: Math.max(0, total - Math.round(total * 0.73) - Math.round(total * 0.18) - Math.round(total * 0.03)),
        }
  const inCount = total === null ? 0 : Math.round(total * 0.55)
  const result =
    total === null
      ? null
      : { ...countOut(total, byClass, { in: inCount, out: total - inCount }), processing_s: Math.max(2, Math.round(total * 0.23)) }
  return {
    job_id: jobId,
    status,
    progress: status === 'running' ? 0.5 : status === 'failed' ? 0.4 : 1,
    error: status === 'failed' ? 'Vidéo illisible : codec non supporté' : null,
    result,
    created_at: createdAt,
    original_filename: fileName,
    kind,
    model_version: 'YOLO26n',
    confidence: 0.4,
    media_purged: mediaPurged,
  }
}

const EXACT_HISTORY_ROWS: JobOutWithExtras[] = [
  historyItem('hist-rond-point-hassan2', '2026-10-27T15:12:00Z', 'rond_point_hassan2.jpg', 'image', 'done', 7),
  historyItem('hist-carrefour-maarif', '2026-10-27T14:05:00Z', 'carrefour_maarif.mp4', 'video', 'done', 176),
  historyItem('hist-i495-48th', '2026-10-27T11:42:00Z', 'I-495 @ 48th St', 'camera', 'done', 312),
  historyItem('hist-bd-zerktouni', '2026-10-26T17:20:00Z', 'bd_zerktouni.mp4', 'video', 'done', 96),
  historyItem('hist-autoroute-a1', '2026-10-26T16:58:00Z', 'autoroute_A1.mp4', 'video', 'failed', null),
  historyItem('hist-route-nuit', '2026-10-25T09:31:00Z', 'route_nuit.mp4', 'video', 'done', 58, true),
  historyItem('hist-ny25a-main', '2026-10-24T18:10:00Z', 'NY-25A @ Main St', 'camera', 'done', 128, true),
]

function buildFillerHistoryRows(): JobOutWithExtras[] {
  const rows: JobOutWithExtras[] = []
  const videoNames = [
    'avenue_hassan2', 'rue_zerktouni', 'boulevard_anfa', 'route_cote', 'carrefour_maarif_soir',
    'autoroute_a3', 'pont_sidi', 'avenue_fal', 'rue_tanger', 'carrefour_gare',
    'boulevard_zerktouni_nuit', 'route_azemmour', 'avenue_mohammed6', 'rue_oued', 'carrefour_place',
    'route_nationale1', 'boulevard_corniche', 'avenue_liberte', 'rue_marrakech', 'carrefour_anfa',
    'route_casa_rabat', 'autoroute_a7', 'rue_ibnsina',
  ]
  const imageNames = ['place_mohammed5', 'rond_point_zerktouni', 'carrefour_fes', 'entree_ville', 'place_nations']
  const cameraNames = [
    'I-87 @ Exit 4', 'I-90 @ Exit 24', 'Broadway @ W 34th', 'NY-27 @ Sunrise Hwy',
    'I-278 @ Exit 2', 'NY-9A @ Chambers St', 'I-495 @ 112th St',
  ]

  const day = 23
  videoNames.forEach((name, index) => {
    const failed = index === 2 || index === 9
    const running = index === 0
    rows.push(
      historyItem(
        `hist-video-filler-${index}`,
        `2026-10-${String(Math.max(1, day - index)).padStart(2, '0')}T${String(8 + (index % 10)).padStart(2, '0')}:${String((index * 7) % 60).padStart(2, '0')}:00Z`,
        `${name}.mp4`,
        'video',
        failed ? 'failed' : running ? 'running' : 'done',
        failed || running ? null : 40 + index * 11,
        index % 5 === 0 && !failed && !running,
      ),
    )
  })
  imageNames.forEach((name, index) => {
    rows.push(
      historyItem(
        `hist-image-filler-${index}`,
        `2026-10-${String(Math.max(1, 20 - index)).padStart(2, '0')}T${String(9 + index).padStart(2, '0')}:15:00Z`,
        `${name}.jpg`,
        'image',
        'done',
        4 + index * 2,
      ),
    )
  })
  cameraNames.forEach((name, index) => {
    rows.push(
      historyItem(
        `hist-camera-filler-${index}`,
        `2026-10-${String(Math.max(1, 19 - index)).padStart(2, '0')}T${String(10 + index).padStart(2, '0')}:05:00Z`,
        name,
        'camera',
        'done',
        90 + index * 14,
        index % 4 === 0,
      ),
    )
  })
  return rows
}

export const MOCK_HISTORY_COMPLET: JobOutWithExtras[] = [...EXACT_HISTORY_ROWS, ...buildFillerHistoryRows()]

/**
 * Jeu de questions / réponses de l'Assistant (F06), repris de `Assistant.dc.html` :
 * une réponse sourcée (2 sources) et une abstention (aucune source assez pertinente).
 * Tant que `POST /v1/rag/ask` répond 503 (module Mehdi non livré), `src/api/rag.ts`
 * retombe sur ce jeu, recherché par mot-clé sur la question posée.
 */
export interface MockRagEntry {
  keywords: string[]
  answer: RagAskOutWithExtras
}

export const MOCK_RAG_ENTRIES: MockRagEntry[] = [
  {
    keywords: ['poids lourd', 'centre-ville', '3,5 t', '18 h'],
    answer: {
      answer:
        "Le Code de la route fixe le cadre général de la circulation des poids lourds [1]. Les restrictions d’horaires et de zones en centre-ville relèvent en revanche d’arrêtés pris par la commune [2]. Pour 18 h à Casablanca, il faut donc consulter l’arrêté municipal en vigueur.",
      sources: [
        {
          document: 'Loi 52-05 · Code de la route',
          article: 'Art. 64',
          excerpt: 'La circulation des véhicules de transport de marchandises est régie par les dispositions du présent code et de ses textes d’application.',
          score: 0.82,
        },
        {
          document: 'Décret 2-10-420',
          article: 'Art. 12',
          excerpt: 'Le président du conseil communal peut, par arrêté motivé, réglementer ou interdire la circulation de certaines catégories de véhicules sur tout ou partie du territoire communal.',
          score: 0.74,
        },
      ],
      retrieved: 20,
      kept: 5,
      cited: 2,
    },
  },
  {
    keywords: ['amende', 'autorisation'],
    answer: {
      answer:
        "Je n’ai trouvé dans le corpus aucun passage qui réponde précisément à cette question. Je préfère ne pas inventer de montant. Reformulez, ou consultez l’arrêté de la commune concernée.",
      sources: [],
      retrieved: 20,
      kept: 0,
      cited: 0,
    },
  },
]

export const MOCK_RAG_DEFAULT: RagAskOutWithExtras = {
  answer:
    "Réponse simulée : le module RAG (Membre 4) n'est pas encore branché. Cette réponse ne vient pas du corpus réel.",
  sources: [],
}

/** Trouve la réponse simulée la plus pertinente pour la question posée (mot-clé simple). */
export function findMockRagAnswer(question: string): RagAskOutWithExtras {
  const normalized = question.toLowerCase()
  const match = MOCK_RAG_ENTRIES.find((entry) => entry.keywords.some((keyword) => normalized.includes(keyword)))
  return match?.answer ?? MOCK_RAG_DEFAULT
}

/** Transcription d'exemple (dictée vocale), reprise de `Assistant_ecoute.dc.html`. */
export const MOCK_TRANSCRIPTION = 'Est-ce qu’un bus peut s’arrêter sur une voie réservée aux taxis ?'
