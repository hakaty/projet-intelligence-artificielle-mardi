# Cahier des charges – Comptage de véhicules avec YOLO pré-entraîné

Oct 27, 2026 · @Hajar

## 1. Présentation du projet

L'équipe réalise le **sujet n°8 : comptage de véhicules avec YOLO pré-entraîné**, livré comme une application intelligente complète : modèle servi par API sécurisée, interface, tests, conteneurisation, suivi MLOps, déploiement et rapport. Un assistant RAG sur la réglementation de la circulation est visé en option pour le bonus (jusqu'à +2 points).

| Élément | Détail |
| --- | --- |
| Module | Développement et déploiement d'applications intelligentes – S2 |
| Sujet | N°8 – Comptage de véhicules avec YOLO pré-entraîné |
| Composant ML (obligatoire) | Détection et comptage de véhicules dans des images et vidéos |
| Assistant RAG (optionnel) | Réglementation de la circulation, réponses avec sources |
| Équipe | À compléter (noms, rôles) |
| Encadrant | À compléter |

### 1.1 Contexte général

Les villes comme Casablanca, Rabat ou Tanger connaissent une hausse continue du trafic routier. Pour décider où élargir une voie, comment régler un feu ou quand restreindre les poids lourds, les gestionnaires ont besoin d'un chiffre simple : **combien de véhicules passent, de quel type, et à quel moment**.

Aujourd'hui, ces données viennent surtout de trois méthodes :

- **Comptage manuel** : un agent compte sur place ou devant une vidéo ; coûteux, fatigant, et peu fiable au-delà de quelques heures.
- **Capteurs physiques** (boucles magnétiques, tubes pneumatiques) : précis, mais chers à poser et à entretenir, et ils distinguent mal les catégories de véhicules.
- **Caméras de surveillance** : déjà installées dans beaucoup de carrefours, mais leurs images sont rarement exploitées automatiquement.

### 1.2 Constat

Les caméras existent, mais l'information qu'elles contiennent reste inutilisée. Or la vision par ordinateur a fortement progressé : des modèles de détection comme **YOLO**, déjà entraînés sur le jeu de données public COCO, reconnaissent nativement les voitures, motos, bus et camions. Il devient possible de compter automatiquement sans entraîner un modèle depuis zéro.

Un modèle seul ne suffit pas pour autant. Pour être réellement utilisable, il doit être servi de façon fiable et sécurisée, testé, reproductible et déployé : c'est précisément l'objet du module « Développement et déploiement d'applications intelligentes ».

### 1.3 Problématique

> **Comment transformer un modèle YOLO pré-entraîné en une application complète, sécurisée et déployable, capable de compter automatiquement les véhicules par catégorie à partir d'une image ou d'une vidéo de trafic ?**

Cette question se décompose en quatre sous-questions :

1. **Précision** : comment éviter de compter deux fois le même véhicule d'une image à l'autre, et mesurer l'erreur de comptage ?
2. **Service** : comment exposer le modèle via une API documentée et protégée contre les accès non autorisés ?
3. **Industrialisation** : comment garantir que le système est testé, reproductible (données et modèles versionnés) et déployable en une commande ?
4. **Valeur ajoutée** (bonus) : comment aider l'utilisateur à interpréter les résultats grâce à un assistant qui répond sur la réglementation de la circulation en citant ses sources ?

### 1.4 Solution proposée

L'équipe développe une application web en trois briques :

| Brique | Rôle | Résultat pour l'utilisateur |
| --- | --- | --- |
| Moteur de comptage | YOLO détecte les véhicules, un algorithme de suivi leur donne un identifiant, une ligne virtuelle les compte | Nombre de véhicules par catégorie et par sens |
| Plateforme applicative | API sécurisée, interface web, tests, Docker, MLflow/DVC, déploiement | Un service en ligne simple à utiliser et fiable |
| Assistant RAG (bonus) | Recherche dans les textes du code de la route et réponse sourcée | Des réponses réglementaires vérifiables |

Le schéma ci-dessous résume le projet de bout en bout.

*Diagram: Une vidéo de trafic entre, des comptages par catégorie sortent (schéma global · entrées, application, sorties et socle technique)*

ENTRÉES\
APPLICATION\
SORTIES\
Image ou vidéo · fichier ou caméra 511NY · ligne de comptage · seuil de confiance\
Moteur de comptage · 1. YOLO détecte les véhicules · 2. ByteTrack les suit · 3. la ligne les compte\
Résultats · comptes par classe · vidéo annotée · tableau de bord\
Question · sur le code de la route · (texte libre)\
Assistant RAG (bonus) · recherche hybride + reranking · réponse citant les articles\
Réponse sourcée · articles cités · extraits vérifiables\
s’exécute sur\
Socle industriel (exigences obligatoires) · API FastAPI sécurisée · interface React + Tailwind · tests · Docker · MLflow/DVC · déploiement · rapport

Le moteur de comptage est le cœur obligatoire du projet ; l'assistant RAG est l'option bonus. Les deux reposent sur le même socle technique exigé par le module.

### 1.5 Utilisateurs cibles

| Profil | Besoin principal |
| --- | --- |
| Gestionnaire ou analyste trafic (commune, bureau d'études) | Obtenir des comptages par catégorie sans comptage manuel |
| Étudiant ou chercheur | Disposer de données de trafic exploitables pour une étude |
| Administrateur de la plateforme | Gérer les accès, les versions du modèle et le corpus documentaire |

## 2. Objectifs et périmètre

L'objectif principal est de compter automatiquement les véhicules par catégorie à partir d'une image ou d'une vidéo, et de rendre ce service accessible, testé et déployable.

### 2.1 Objectifs

1. Détecter les véhicules avec un modèle YOLO pré-entraîné (ex. YOLO26n d'Ultralytics, optimisé pour le CPU), sans réentraînement complet.
2. Suivre les véhicules entre les images d'une vidéo (tracking ByteTrack ou BoT-SORT) pour éviter de compter deux fois le même.
3. Compter les véhicules qui franchissent une ligne virtuelle, par classe (voiture, moto, bus, camion) et par sens.
4. Exposer le service via une API REST documentée et sécurisée.
5. Offrir une interface web pour téléverser un média et visualiser les résultats.
6. Industrialiser le projet : tests, Docker, MLflow/DVC, procédure de déploiement.
7. Bonus : intégrer un assistant RAG qui répond aux questions sur la réglementation de la circulation en citant ses sources.

### 2.2 Périmètre

| Inclus | Exclu |
| --- | --- |
| Images (JPG, PNG) et vidéos courtes (MP4, ≤ 2 min) | Flux caméra en temps réel 24/7 |
| 4 classes COCO : car, motorcycle, bus, truck | Lecture de plaques d'immatriculation |
| Comptage par ligne virtuelle et par sens | Estimation de vitesse, verbalisation |
| Ajustement optionnel (fine-tuning léger) si les métriques sont insuffisantes | Entraînement d'un modèle depuis zéro |
| Déploiement sur une machine ou un service cloud gratuit | Haute disponibilité multi-région |

### 2.3 Données

- **Évaluation** : un petit jeu annoté (≈ 100 à 200 images ou quelques vidéos) issu de jeux publics, par exemple UA-DETRAC ou des vidéos de trafic libres de droits, versionné avec DVC.
- **Vérité terrain du comptage** : comptage manuel sur 3 à 5 vidéos de test pour mesurer l'erreur de comptage.
- **Corpus RAG** : textes réglementaires publics (code de la route, guides de sécurité routière), versionnés avec DVC.
- Aucune donnée personnelle n'est conservée : les vidéos sont supprimées après traitement, sauf choix explicite de l'utilisateur.

### 2.4 Sources de données

La meilleure source pour le comptage est **UA-DETRAC** : ce sont des vidéos de caméras fixes de carrefour, annotées image par image avec le type de véhicule, exactement le cas d'usage du projet. Elle est complétée par des vidéos libres (Pexels) pour la démonstration et, pour le RAG, par la **loi 52-05** portant Code de la route marocain.

#### a) Vidéos et images de trafic (évaluation du modèle et du comptage)

| Source | Où la récupérer | Contenu | Licence | Points forts | Limites |
| --- | --- | --- | --- | --- | --- |
| **UA-DETRAC** (recommandée) | [Article et présentation](https://arxiv.org/pdf/1511.04136) ; version prête au format YOLO sur [Hugging Face](https://huggingface.co/datasets/thundarstrom/traffic-vehicle-detection) | 100 séquences vidéo de trafic réel, plus de 140 000 images, boîtes et type de véhicule ; la version Hugging Face contient 23 319 images en format YOLO (car, bus, truck, van) | Recherche ; version Hugging Face en CC-BY-4.0 | Vidéos continues avec suivi annoté, idéal pour mesurer l'erreur de comptage | Trafic chinois ; pas de classe moto |
| **MIO-TCD** | [tcd.miovision.com](https://tcd.miovision.com/challenge/dataset.html) | 137 743 images de caméras de trafic annotées (11 classes dont car, bus, motorcycle) | CC BY-NC-SA 4.0 (non commercial) | Très grand, inclut les motos | Images isolées, pas de vidéos : inutile pour évaluer le suivi |
| **Roboflow Universe** | [universe.roboflow.com](https://universe.roboflow.com/shivin/vehicle-detection-pvvca) (nombreux jeux « vehicle detection ») | Jeux de quelques centaines à quelques milliers d'images, export direct en format YOLO | Souvent CC BY 4.0, à vérifier par jeu | Téléchargement en un clic, prêt pour un fine-tuning | Qualité d'annotation variable selon l'auteur |
| **Pexels Videos** | [pexels.com/videos](https://www.pexels.com/videos/) (recherche « traffic ») | Vidéos de trafic HD et 4K, sans annotation | [Licence Pexels](https://help.pexels.com/hc/en-us/articles/360042295174) : usage gratuit sans attribution | Idéal pour la démo et les tests de l'interface | Pas d'annotation : le comptage de référence doit être fait à la main |
| **Enregistrements propres** | Tournage par l'équipe (ex. passerelle piétonne à Casablanca), smartphone fixé | Trafic local réel (motos, petits taxis, camionnettes) | Propriété de l'équipe | Représentatif du contexte marocain, valorisant en soutenance | À annoter soi-même ; flouter visages et plaques (loi 09-08 sur les données personnelles) |
| **API 511NY (caméras en direct)** | 511ny.org/api, avec la clé de l'équipe | Flux vidéo des caméras de trafic de l'État de New York, incidents en temps réel | Accord développeur 511NY (à respecter) | Vraies caméras fixes, conditions variées, démonstration en direct | Non annoté ; trafic américain ; nombre d'appels limité |

**Pourquoi UA-DETRAC ?** C'est la seule source qui combine vidéos continues, caméra fixe et annotations par véhicule. Cela permet de calculer à la fois la mAP de détection et l'erreur de comptage après suivi, les deux métriques clés du projet. La version Hugging Face, déjà au format YOLO, évite une conversion longue.

**Stratégie retenue** : UA-DETRAC pour l'évaluation chiffrée, 3 à 5 vidéos Pexels ou propres comptées à la main pour la vérité terrain et la démonstration, et un jeu Roboflow uniquement si un fine-tuning s'avère nécessaire.

#### Source complémentaire : l'API 511NY (caméras de trafic en direct)

**Ce que c'est :** 511NY est le service officiel d'information routière du département des Transports de l'État de New York (NYSDOT). Il propose une API développeur gratuite, accessible avec une clé personnelle. L'équipe a obtenu une clé de ce service.

**Ce que fait l'API :** elle renvoie, en temps réel, les données de trafic publiées par le NYSDOT. Chaque requête est envoyée à l'adresse de base `https://511ny.org/api`, avec la clé en paramètre ([description de l'API 511NY](https://jentic.com/apis/511ny.org/511ny)).

| Endpoint | Données renvoyées | Utilité pour le projet |
| --- | --- | --- |
| **GetCameras** | Liste des caméras de trafic : position et adresse du flux vidéo | **Principale** : obtenir de vraies vidéos de caméras fixes, exactement le cas d'usage du comptage |
| GetEvents | Incidents en cours : accidents, travaux, fermetures, avec lieu et gravité | Optionnelle : expliquer un pic ou une baisse de trafic près d'une caméra |
| GetMessageSigns | Panneaux à messages variables et texte affiché | Non utilisée |
| GetAlerts | Alertes et avis du NYSDOT | Non utilisée |
| GetWinterRoadConditions | État des routes en hiver | Non utilisée |

**Comment le projet l'utilise :**

1. **Vidéos de test variées** : capturer des extraits de 30 à 60 secondes sur des caméras différentes (jour, nuit, pluie, neige, autoroute, carrefour) pour tester la robustesse du comptage au-delà d'UA-DETRAC.
2. **Démonstration en direct** (fonctionnalité F12, souhaitée) : l'utilisateur choisit une caméra dans une liste, le backend capture un court extrait de son flux, puis le comptage s'exécute comme pour une vidéo téléversée. C'est une démonstration très convaincante en soutenance.
3. **Contexte** (optionnel) : afficher les incidents signalés près de la caméra analysée.

Le périmètre reste le même : l'application capture un extrait court à la demande ; elle ne surveille pas une caméra en continu.

**Intégration technique :** un service backend, `CameraFeedService`, appelle GetCameras (avec un cache d'une heure), capture l'extrait avec OpenCV/FFmpeg, puis crée un `MediaFile` qui suit exactement le même pipeline qu'une vidéo téléversée.

**Protection de la clé :**

- La clé est stockée dans la variable d'environnement `NY511_API_KEY` : fichier `.env` exclu de Git en local, secrets GitHub Actions pour la CI, variables du serveur en production.
- Elle n'est **jamais** écrite dans le code, le dépôt Git, le rapport ou le frontend React : seul le backend FastAPI appelle 511NY, pour que la clé ne soit jamais visible dans le navigateur.
- Si la clé est exposée par erreur, elle est régénérée depuis le compte développeur 511NY.

**Limites et précautions :**

- **Conditions d'utilisation** : l'accord développeur de 511NY doit être lu et respecté, en particulier sur l'enregistrement et la diffusion des images des caméras. Les extraits sont supprimés après 24 h comme les autres médias.
- **Nombre d'appels limité** : les autres sites 511 de la même plateforme autorisent 10 appels par minute ([511 Wisconsin](https://511wi.gov/developers/help)) ; la limite exacte de 511NY est à vérifier. Le cache d'une heure sur la liste des caméras évite de la dépasser.
- **Trafic américain** : peu de motos et des véhicules différents de ceux du Maroc. 511NY complète UA-DETRAC mais ne le remplace pas : ses vidéos ne sont pas annotées, donc elles ne servent pas à calculer la mAP.
- **Disponibilité** : certaines caméras peuvent être hors service ; l'application doit afficher un message clair si un flux ne répond pas.

#### b) Textes réglementaires (corpus de l'assistant RAG)

| Source | Où la récupérer | Contenu | Points forts | Limites |
| --- | --- | --- | --- | --- |
| **Loi 52-05 portant Code de la route** (recommandée) | Publiée sur le site de la NARSA, [narsa.ma](https://www.narsa.ma), dans sa version modifiée par la loi 116-14 ([Hespress](https://fr.hespress.com/189609-ministere-de-lequipement-aucune-modification-au-niveau-de-la-loi-portant-code-de-la-route.html)) | Texte de loi officiel : règles, infractions, sanctions | Source officielle, en français, articles numérotés faciles à citer | Une révision est en préparation : noter la date de version du corpus |
| **Décrets d'application** | Site du ministère du Transport et de la Logistique, ex. [décret 2-10-420 sur les règles de circulation](https://mtl.fornetmaroc.com/sites/default/files/reglementation/transport-routier/D%C3%A9cret%202.10.420%20Fr.pdf) | Règles détaillées : vitesses, priorités, catégories de véhicules | Précis et directement utiles pour les questions pratiques | PDF scannés en partie : extraction de texte à vérifier |
| **Guides de la NARSA** | [narsa.ma](https://www.narsa.ma) | Conseils de sécurité, campagnes de prévention | Langage simple, utile pour vulgariser | Pas de valeur juridique |

**Pourquoi la loi 52-05 ?** C'est le texte de référence au Maroc, publié par une autorité officielle et structuré en articles. L'assistant peut donc citer une source précise (« article X de la loi 52-05 »), ce qui répond directement à l'exigence « RAG avec sources » du bonus.

Toutes ces données sont versionnées avec DVC ; la date de téléchargement de chaque source est consignée dans le rapport.

## 3. Besoins fonctionnels

L'application sert deux profils : l'**utilisateur** (analyste trafic, étudiant, gestionnaire) qui soumet des médias et consulte les comptages, et l'**administrateur** qui gère les clés d'accès, les modèles et le corpus RAG.

| ID | Exigence | Priorité |
| --- | --- | --- |
| F1 | Téléverser une image ; recevoir les boîtes détectées, la classe, la confiance et le nombre par classe | Obligatoire |
| F2 | Téléverser une vidéo ; recevoir le comptage total et par classe des véhicules franchissant une ligne | Obligatoire |
| F3 | Définir la ligne de comptage (coordonnées) et le seuil de confiance dans la requête | Obligatoire |
| F4 | Obtenir une vidéo ou image annotée (boîtes, identifiants de suivi, compteur) | Obligatoire |
| F5 | Suivre l'état d'un traitement vidéo long (job asynchrone : en attente, en cours, terminé, échec) | Obligatoire |
| F6 | Consulter l'historique des analyses et exporter les résultats en CSV/JSON | Souhaité |
| F7 | Afficher un tableau de bord : comptage par classe, évolution dans le temps de la vidéo | Souhaité |
| F8 | S'authentifier (clé API ou JWT) ; refuser les appels non autorisés | Obligatoire |
| F9 | Consulter la version du modèle utilisé et l'état du service (`/health`) | Obligatoire |
| F10 | Poser une question sur la réglementation de la circulation et recevoir une réponse avec sources citées | Bonus |
| F11 | Administrateur : ajouter ou mettre à jour des documents du corpus RAG et relancer l'indexation | Bonus |
| F12 | Choisir une caméra de trafic 511NY, capturer un extrait de 30 à 60 s et lancer le comptage dessus | Souhaité |

### 3.1 Cas d'utilisation et acteurs

Le diagramme ci-dessous, au format UML, montre qui utilise la plateforme et pour faire quoi. L'utilisateur et l'administrateur passent par l'interface web ; l'ingénieur ML travaille sur la chaîne MLOps ; trois systèmes interviennent automatiquement.

*Diagram: Trois acteurs humains et trois systèmes utilisent la plateforme (diagramme de cas d'utilisation · 6 acteurs, 18 cas d'utilisation)*

Plateforme TrafficCount\
«extend»\
«extend»\
«include»\
«include»\
«extend»\
Utilisateur\
Administrateur\
Ingénieur ML\
«système» · Planificateur\
«système» · Service LLM · (API externe)\
UC1 · S’authentifier\
UC2 · Lancer un comptage\
UC3 · Téléverser un média\
UC4 · Régler la ligne et le seuil\
UC5 · Suivre le traitement\
UC16 · Purger les médias (24 h)\
UC6 · Consulter les résultats\
UC7 · Exporter CSV ou JSON\
UC8 · Consulter l’historique\
UC9 · bonus · Interroger l’assistant RAG\
UC10 · Gérer les comptes\
UC11 · bonus · Gérer le corpus RAG\
UC12 · Superviser le service\
UC13 · Versionner les données\
UC14 · Évaluer modèles et RAG\
UC15 · Promouvoir le modèle\
UC18 · bonus · Poser une question à la voix\
«système» · API 511NY · (caméras)\
UC17 · Analyser une caméra 511NY

À gauche, les acteurs de l'application web ; à droite, l'ingénieur ML et les trois acteurs système. Les flèches en pointillés indiquent les relations « include » et « extend », expliquées sous le tableau des cas d'utilisation.

#### Description détaillée des acteurs

Le système compte **trois acteurs humains** (utilisateur, administrateur, ingénieur ML) et **trois acteurs système** secondaires (service LLM, planificateur, API 511NY). Un acteur principal déclenche un cas d'utilisation ; un acteur secondaire est sollicité par le système pour le réaliser.

| Acteur | Type | Point d'entrée | Rôle en une phrase |
| --- | --- | --- | --- |
| Utilisateur (analyste trafic) | Humain, principal | Interface React | Obtient des comptages de véhicules à partir de ses vidéos |
| Administrateur | Humain, principal (hérite de l'utilisateur) | Interface React, pages admin | Gère les accès, le corpus RAG et la santé du service |
| Ingénieur ML | Humain, principal technique | MLflow, DVC, scripts Python | Évalue, compare et met en production les modèles |
| Service LLM | Système externe, secondaire | Appelé par l'API | Rédige les réponses de l'assistant à partir des passages trouvés |
| Planificateur | Système interne, secondaire | Tâche planifiée du backend | Supprime automatiquement les médias de plus de 24 h |
| API 511NY | Système externe, secondaire | Appelée par le backend (CameraFeedService) | Fournit la liste des caméras de trafic de New York et l'adresse de leur flux vidéo |

#### Acteur 1 : Utilisateur (analyste trafic)

**Qui ?** Un agent de commune, un ingénieur de bureau d'études, un étudiant ou un chercheur qui a besoin de données de trafic. Il n'a pas de compétence en intelligence artificielle : l'application doit lui masquer toute la complexité technique.

**Objectif principal :** obtenir rapidement un comptage fiable des véhicules, par catégorie et par sens, sans compter à la main.

**Ce qu'il peut faire :**

- se connecter avec son e-mail et son mot de passe ;
- téléverser une image ou une vidéo de trafic, placer la ligne de comptage et régler le seuil de confiance ;
- lancer un comptage et suivre sa progression ;
- consulter la vidéo annotée, les compteurs et les graphiques, puis exporter les résultats en CSV ou JSON ;
- retrouver ses analyses passées dans l'historique ;
- poser des questions sur le code de la route à l'assistant (bonus).

**Droits et limites :** il ne voit que **ses propres** analyses. Il n'accède à aucune page d'administration ; toute tentative renvoie une erreur 403.

**Précondition :** posséder un compte actif, créé par l'administrateur.

**Scénario type :**

1. L'analyste se connecte et ouvre « Nouvelle analyse ».
2. Il dépose la vidéo d'un carrefour et place la ligne de comptage sur la chaussée.
3. Il lance le comptage ; une barre de progression s'affiche.
4. Moins d'une minute plus tard, il consulte les résultats et exporte le fichier CSV pour son rapport.

#### Acteur 2 : Administrateur

**Qui ?** Le responsable de la plateforme : un membre de l'équipe projet pendant le semestre, puis l'organisme qui l'exploiterait.

**Relation avec l'utilisateur :** l'administrateur **hérite** de l'utilisateur (généralisation UML). Il peut donc faire tout ce que fait un utilisateur, plus les tâches d'administration.

**Objectifs :** contrôler qui accède au service, garder l'assistant à jour et vérifier que tout fonctionne.

**Ce qu'il peut faire en plus :**

- créer, désactiver ou supprimer des comptes et attribuer les rôles ;
- ajouter ou mettre à jour des documents du corpus réglementaire, puis relancer l'indexation (bonus) ;
- superviser le service : état de l'API, version du modèle en production, journaux d'erreurs.

**Droits et limites :** son jeton JWT porte le rôle « admin », vérifié par l'API sur chaque endpoint réservé. Il n'entraîne ni ne change le modèle : c'est le rôle de l'ingénieur ML.

#### Acteur 3 : Ingénieur ML

**Qui ?** Le membre de l'équipe chargé du modèle. Il travaille **en dehors de l'interface web**, avec MLflow, DVC et des scripts Python.

**Objectif :** garantir que le modèle en production est le meilleur disponible et que chaque résultat est reproductible.

**Ce qu'il peut faire :**

- versionner les données (vidéos de test, jeu d'évaluation, corpus RAG) avec DVC ;
- évaluer et comparer les modèles (YOLO26n, YOLO11n, YOLOv8n) sur la mAP, l'erreur de comptage et la vitesse, avec suivi dans MLflow, et évaluer l'assistant RAG avec RAGAS (approche de référence contre approche retenue) ;
- promouvoir le meilleur modèle au statut « Production » dans le registre MLflow, que l'API charge ensuite.

**Droits et limites :** accès au serveur MLflow et au stockage DVC. Il n'a pas besoin de compte dans l'application et n'accède pas aux vidéos des utilisateurs.

#### Acteur 4 : Service LLM (acteur secondaire externe)

**Qui ?** Un modèle de langage appelé par API (par exemple Mistral AI), ou un modèle local via Ollama en solution de repli.

**Rôle :** quand un utilisateur interroge l'assistant, l'API lui envoie la question et les passages du code de la route retrouvés par la recherche hybride (Qdrant) puis triés par le reranker. Il renvoie une réponse rédigée en français, que l'API complète avec les sources citées.

**Limites :** il ne reçoit **jamais** de vidéo ni de donnée personnelle, seulement la question et des extraits de textes publics. Il ne décide de rien : il n'agit que lorsque la plateforme l'appelle.

#### Acteur 5 : Planificateur (acteur secondaire interne)

**Qui ?** Une tâche automatique du backend (par exemple APScheduler ou une tâche cron dans le conteneur), sans intervention humaine.

**Rôle :** toutes les heures, il supprime les vidéos téléversées et annotées de plus de 24 h. Les résultats chiffrés restent dans l'historique.

**Pourquoi un acteur ?** C'est le temps qui déclenche ce cas d'utilisation, et non une personne. Le représenter rend visible l'engagement de confidentialité du projet.

#### Acteur 6 : API 511NY (acteur secondaire externe)

**Qui ?** Le service d'information routière officiel du département des Transports de l'État de New York (NYSDOT), interrogé avec la clé développeur de l'équipe.

**Rôle :** quand l'utilisateur veut analyser une caméra en direct (UC17), le backend demande à 511NY la liste des caméras puis l'adresse du flux choisi. Il capture ensuite un extrait de 30 à 60 secondes, qui suit le même pipeline qu'une vidéo téléversée.

**Limites :** l'application ne lui envoie aucune donnée personnelle ; elle ne fait que lire des données publiques. Seul le backend l'appelle, pour que la clé ne soit jamais visible dans le navigateur. Le nombre d'appels est limité : la liste des caméras est mise en cache pendant une heure.

#### Liste des cas d'utilisation

| ID | Cas d'utilisation | Acteur(s) | Description | Relation | Priorité |
| --- | --- | --- | --- | --- | --- |
| UC1 | S'authentifier | Utilisateur, administrateur | Connexion par e-mail et mot de passe, réception d'un jeton JWT | Précondition des cas UC2 à UC12 | Obligatoire |
| UC2 | Lancer un comptage | Utilisateur | Crée un job de comptage à partir d'un média et de réglages | Inclut UC3 et UC4 | Obligatoire |
| UC3 | Téléverser un média | (inclus dans UC2) | Envoi d'une image ou d'une vidéo, contrôle du type, de la taille et de la durée | Inclus | Obligatoire |
| UC4 | Régler la ligne et le seuil | (inclus dans UC2) | Placement de la ligne de comptage, seuil de confiance, classes à compter | Inclus | Obligatoire |
| UC5 | Suivre le traitement | Utilisateur | Affiche l'état du job : en attente, en cours, terminé, échec | — | Obligatoire |
| UC6 | Consulter les résultats | Utilisateur | Vidéo annotée, compteurs par classe et par sens, graphiques | — | Obligatoire |
| UC7 | Exporter les résultats | Utilisateur | Téléchargement en CSV ou JSON | Étend UC6 | Souhaité |
| UC8 | Consulter l'historique | Utilisateur | Liste des analyses passées de l'utilisateur | — | Souhaité |
| UC9 | Interroger l'assistant RAG | Utilisateur, service LLM | Question sur le code de la route, réponse avec sources citées | — | Bonus |
| UC10 | Gérer les comptes | Administrateur | Création, désactivation et rôles des comptes | — | Obligatoire |
| UC11 | Gérer le corpus RAG | Administrateur | Ajout de documents et réindexation | — | Bonus |
| UC12 | Superviser le service | Administrateur | État de l'API, version du modèle, journaux | — | Souhaité |
| UC13 | Versionner les données | Ingénieur ML | Suivi des jeux de données et du corpus avec DVC | — | Obligatoire |
| UC14 | Évaluer modèles et RAG | Ingénieur ML | Évaluation des modèles YOLO (YOLO26n, YOLO11n, YOLOv8n) et de l'assistant RAG (RAGAS), suivie dans MLflow | — | Obligatoire |
| UC15 | Promouvoir le modèle | Ingénieur ML | Passage du meilleur modèle au statut « Production » | — | Obligatoire |
| UC16 | Purger les médias | Planificateur | Suppression des vidéos de plus de 24 h | — | Souhaité |
| UC17 | Analyser une caméra 511NY | Utilisateur, API 511NY | Choix d'une caméra de trafic, capture d'un extrait de 30 à 60 s, puis comptage comme pour une vidéo téléversée | Étend UC2 | Souhaité |
| UC18 | Poser une question à la voix | Utilisateur | Question enregistrée au micro, transcription modifiable avant envoi, lecture vocale de la réponse | Étend UC9 | Bonus |

**Lire les relations du diagramme :**

- **« include » (inclusion)** : le cas inclus est **toujours** exécuté. Lancer un comptage implique forcément de téléverser un média et de régler la ligne.
- **« extend » (extension)** : le cas étendu est **facultatif**. L'utilisateur consulte ses résultats et peut, s'il le souhaite, les exporter.
- **Généralisation** (flèche à triangle vide) : l'administrateur est un utilisateur particulier ; il hérite de tous ses cas d'utilisation.
- **Contours en pointillés** : cas d'utilisation de l'option bonus (assistant RAG).

### 3.2 Endpoints de l'API

| Méthode | Route | Rôle |
| --- | --- | --- |
| POST | `/auth/token` | Obtenir un jeton JWT |
| GET | `/health` | État du service et version du modèle |
| POST | `/v1/detect/image` | Détection et comptage sur une image |
| POST | `/v1/count/video` | Lancer un comptage vidéo (retourne un `job_id`) |
| GET | `/v1/jobs/{job_id}` | État et résultat du job |
| GET | `/v1/jobs/{job_id}/annotated` | Télécharger la vidéo annotée |
| GET | `/v1/history` | Historique des analyses de l'utilisateur |
| POST | `/v1/rag/ask` | Question à l'assistant RAG (bonus) |
| POST | `/v1/rag/documents` | Ajout de documents au corpus, rôle admin (bonus) |
| POST | /auth/refresh | Renouveler le jeton d'accès à partir du cookie HttpOnly (voir FE5) |
| GET | /v1/cameras | Liste des caméras 511NY disponibles (mise en cache 1 h) |
| POST | /v1/cameras/{camera\_id}/capture | Capturer un extrait du flux et lancer un comptage (retourne un job\_id) |
| POST | `/v1/rag/transcribe` | Transcrire une question vocale en texte ; le fichier audio est supprimé aussitôt (bonus, voir 7.10) |

### 3.3 Fonctionnalités frontend : options et choix

L'interface est développée en **React + Tailwind CSS**, avec TypeScript et Vite, pour obtenir un design moderne et professionnel. Pour chaque fonctionnalité, trois options sont comparées selon quatre critères : qualité du rendu, rapidité de développement, maintenabilité et facilité d'apprentissage. L'interface ne contient aucune logique ML : elle consomme uniquement l'API FastAPI.

*Lecture des tableaux : l'en-tête est en bleu, l'option retenue est surlignée en vert.*

#### FE1. Framework de l'interface

L'interface permet de se connecter, téléverser un média, régler le comptage, voir les résultats et discuter avec l'assistant.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **React + TypeScript + Vite + Tailwind CSS** | Design totalement libre et moderne, écosystème très riche, compétence très demandée en entreprise, build rapide avec Vite | JavaScript/TypeScript à apprendre, plus de code qu'avec un outil Python | **Retenu** |
| Streamlit | 100 % Python, très rapide à développer | Design standard et peu personnalisable, rechargement à chaque interaction | Non |
| Reflex (Python vers React) | Python uniquement, rendu moderne | Communauté plus petite, moins de composants et de tutoriels | Non |

**Choix : React + Tailwind CSS.** C'est l'option qui donne le meilleur design en soutenance. TypeScript détecte les erreurs dès l'écriture du code, et Vite assure un démarrage et un build rapides.

#### FE2. Bibliothèque de composants

Boutons, formulaires, tableaux, fenêtres et onglets réutilisables.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **shadcn/ui** | Construit sur Tailwind, composants accessibles (Radix UI), code copié dans le projet donc entièrement modifiable | Composants à ajouter un par un | **Retenu** |
| Material UI (MUI) | Très complet, documentation riche | Style « Google » reconnaissable, cohabite mal avec Tailwind | Non |
| Tailwind seul | Liberté totale | Chaque composant à coder et à rendre accessible soi-même | Non |

**Choix : shadcn/ui.** Il apporte des composants soignés et accessibles tout en restant 100 % Tailwind, donc cohérent avec le reste du design.

#### FE3. Navigation entre les pages

Cinq pages : connexion, nouvelle analyse, résultats, historique, assistant.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **React Router** | Standard, simple, routes protégées faciles à écrire | Pas de rendu côté serveur | **Retenu** |
| Next.js | Rendu côté serveur, routage par fichiers | Inutile ici (pas de SEO), ajoute un serveur Node à déployer | Non |
| TanStack Router | Routage typé avec TypeScript | Plus récent, moins de tutoriels | Non |

**Choix : React Router.** L'application est une interface privée derrière une connexion : une application monopage (SPA) suffit et se déploie en simples fichiers statiques.

#### FE4. Appels à l'API et gestion des données

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **TanStack Query + Axios** | Cache, chargement, erreurs et rafraîchissement gérés automatiquement ; Axios ajoute le jeton à chaque requête | Notion de cache à comprendre | **Retenu** |
| fetch + useEffect | Aucune dépendance | Chargement, erreurs et cache à coder à la main, bugs fréquents | Non |
| Redux Toolkit Query | Puissant | Trop lourd pour la taille du projet | Non |

**Choix : TanStack Query + Axios.** Le code des pages reste court et les états « chargement » et « erreur » sont affichés de façon cohérente partout.

#### FE5. Connexion et conservation du jeton JWT

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **Jeton d'accès en mémoire + jeton de rafraîchissement en cookie HttpOnly** | Le plus sûr : le jeton n'est pas lisible par un script malveillant | Nécessite un endpoint /auth/refresh côté API | **Retenu** |
| localStorage | Très simple, survit au rafraîchissement | Vulnérable aux attaques XSS | Non |
| sessionStorage | Simple, effacé à la fermeture de l'onglet | Même faiblesse XSS que localStorage | Non |

**Choix : mémoire + cookie HttpOnly.** C'est la pratique recommandée, et elle renforce la partie « API sécurisée » évaluée par le module.

#### FE6. Téléversement du média et placement de la ligne de comptage

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **react-dropzone + ligne déplaçable à la souris (react-konva)** | Glisser-déposer du fichier, ligne placée directement sur la première image, dans n'importe quelle direction | Deux bibliothèques à apprendre | **Retenu** |
| Champ fichier + curseurs | Très simple | Peu intuitif, ligne limitée | Non |
| Fabric.js | Édition graphique très complète | Surdimensionné et difficile à intégrer à React | Non |

**Choix : react-dropzone + react-konva.** L'utilisateur voit et déplace la ligne sur l'image avant de lancer le calcul ; ses coordonnées sont envoyées à l'API.

#### FE7. Affichage de la vidéo annotée

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **Balise HTML5 video + MP4 H.264** | Native, légère, lue par tous les navigateurs | Commandes de base uniquement | **Retenu** |
| react-player | API React simple | Pensé pour YouTube et autres plateformes, inutile ici | Non |
| Video.js | Lecteur très personnalisable | Lourd pour ce besoin | Non |

**Choix : balise video native**, stylée avec Tailwind. Le backend encode la vidéo en H.264 pour garantir la lecture.

#### FE8. Tableau de bord et graphiques

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **Recharts** | Composants React natifs, personnalisables avec les couleurs Tailwind, légers | Moins de types de graphiques que Plotly | **Retenu** |
| Chart.js (react-chartjs-2) | Populaire, performant | Rendu en canvas plus difficile à styliser | Non |
| Plotly.js | Très riche et interactif | Très lourd (plusieurs Mo) | Non |

**Choix : Recharts.** Les graphiques en barres et en lignes nécessaires s'intègrent naturellement au design.

#### FE9. Suivi d'un traitement vidéo long

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **Interrogation périodique avec TanStack Query (toutes les 2 s)** | Une seule option à activer, arrêt automatique quand le job est terminé | Quelques requêtes inutiles | **Retenu** |
| WebSocket | Mises à jour instantanées | Code serveur et client plus complexe | Évolution possible |
| Server-Sent Events | Flux léger du serveur vers le client | Gestion des reconnexions à prévoir | Non |

**Choix : interrogation périodique.** Pour des traitements de moins de deux minutes, c'est le meilleur rapport simplicité/résultat.

#### FE10. Historique et export

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **TanStack Table + composant Table de shadcn/ui** | Tri, filtres et pagination, rendu cohérent avec le design | Configuration initiale | **Retenu** |
| AG Grid | Très complet | Lourd, style difficile à harmoniser | Non |
| Tableau HTML simple | Rapide | Ni tri ni pagination | Non |

**Choix : TanStack Table.** L'export CSV/JSON se fait par un bouton qui appelle l'API.

#### FE11. Interface de l'assistant RAG (bonus)

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **Composant de chat maison avec shadcn/ui** | Design sur mesure, sources affichées en cartes cliquables sous chaque réponse | À coder (quelques composants) | **Retenu** |
| Vercel AI SDK (useChat) | Streaming des réponses intégré | Pensé pour un backend Next.js, adaptation nécessaire | Non |
| Bibliothèque de chat toute faite | Rapide | Style difficile à harmoniser avec Tailwind | Non |

**Choix : chat maison avec shadcn/ui.** Il reste cohérent avec le reste de l'application et met en valeur les sources citées.

#### FE12. Formulaires et validation

Connexion, réglages du comptage, ajout de documents au corpus.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **React Hook Form + Zod** | Validation typée, messages d'erreur clairs, intégré à shadcn/ui | Deux bibliothèques | **Retenu** |
| Formik + Yup | Connu | Moins performant, moins maintenu | Non |
| États React manuels | Aucune dépendance | Beaucoup de code répétitif | Non |

**Choix : React Hook Form + Zod.** Les erreurs de saisie sont bloquées dans le navigateur, avant même l'appel à l'API qui revalide de son côté.

#### FE13. Assistant vocal : micro et lecture de la réponse (bonus)

Enregistrer une question à la voix sur la page Assistant, afficher sa transcription modifiable, puis lire la réponse à voix haute.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **MediaRecorder + bouton « maintenir pour parler » + speechSynthesis** | Fonctionne dans tous les navigateurs récents ; l'audio ne part que vers notre API ; lecture vocale gratuite et intégrée au navigateur | Un peu plus de code (envoi du fichier audio à l'API) | **Retenu** |
| Web Speech API (SpeechRecognition) | Aucun code backend, transcription instantanée | Absente de Firefox ; l'audio est envoyé aux serveurs de Google ; qualité impossible à mesurer ou à régler | Non |
| Écoute continue avec détection de voix | Mains libres | Déclenchements involontaires, bruit ambiant, micro ouvert en permanence (vie privée), plus complexe | Non |

**Choix : MediaRecorder avec un bouton « maintenir pour parler », et speechSynthesis pour la lecture.** L'utilisateur garde le contrôle du micro, la transcription reste modifiable avant l'envoi, et la saisie au clavier reste toujours disponible.

#### FE14. Animations et transitions

Rendre visibles les changements de page et d'état (passage d'une page à l'autre, étapes de l'analyse, fin du comptage, chargement) sans ralentir un outil de travail.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **View Transitions (React Router) + transitions CSS Tailwind + Motion pour les cas précis** | Changement de page natif du navigateur, sans bibliothèque ; CSS pour les survols et fondus ; Motion seulement pour les compteurs et les fenêtres | Deux techniques à connaître ; View Transitions arrivée récemment dans Firefox (repli : changement de page sans animation) | **Retenu** |
| Motion (ex-Framer Motion) partout | Une seule API, très complète | Environ 30 Ko de JavaScript en plus ; tentation d'animer trop de choses | Non |
| CSS seul (Tailwind) | Aucune dépendance, très léger | Pas d'animation à la sortie d'une page ni de compteur qui défile sans code maison | Non |

**Choix : View Transitions pour les pages, CSS pour les micro-interactions, Motion pour les compteurs et les fenêtres.** Chaque outil sert là où il est le plus simple.

**Règles appliquées dans la maquette :**

- durée de 150 à 300 ms (900 ms pour le compteur des résultats, le moment fort) ; jamais d'attente imposée à l'utilisateur ;
- changement de page : le contenu apparaît en fondu et monte de 8 px, la barre latérale et l'en-tête restent fixes ;
- étapes 1 → 2 → 3 : glissement latéral de 16 px, coche du stepper qui se dessine ;
- résultats : les compteurs défilent de 0 au total, puis les tuiles des classes apparaissent l'une après l'autre ;
- attente : barre de progression rayée en mouvement, squelettes de chargement à la place des écrans vides ;
- assistant vocal : point rouge qui pulse et onde sonore pendant l'écoute ;
- accessibilité : toutes les animations sont coupées quand l'utilisateur a activé « réduire les animations » dans son système (`prefers-reduced-motion`).

### 3.4 Fonctionnalités backend : options et choix

Le backend porte l'essentiel de la note : modèle, API sécurisée, traitement et traçabilité. Les choix privilégient des outils Python éprouvés, gratuits et faciles à conteneuriser.

#### BE1. Framework de l'API

Expose les endpoints de détection, de comptage, d'historique et du RAG.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **FastAPI** | Documentation OpenAPI (Swagger) générée automatiquement, validation Pydantic, asynchrone, sécurité OAuth2/JWT intégrée | Plus récent que Flask | **Retenu** |
| Flask | Très connu, simple | Documentation et validation à ajouter à la main (extensions) | Non |
| Django REST Framework | Très complet (admin, ORM, permissions) | Lourd pour un service de modèle, courbe d'apprentissage | Non |

**Choix : FastAPI.** Il répond directement à l'exigence « API documentée et sécurisée » : la documentation /docs est produite sans effort et la validation des entrées est automatique.

#### BE2. Modèle de détection

Détecte les véhicules dans chaque image.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **YOLO26n (Ultralytics, janvier 2026)** | Dernière génération, conçue pour le CPU et l'embarqué, sans étape NMS, même API que les versions précédentes | Plus récent : moins de tutoriels et de retours d'expérience | **Retenu** |
| YOLOv8n (Ultralytics) | Très documenté, nombreux exemples de comptage | Génération plus ancienne, moins rapide sur CPU | Référence de comparaison |
| YOLO11n (Ultralytics) | Génération intermédiaire, bon compromis | Dépassé par YOLO26 pour l'inférence CPU | Comparé dans MLflow |

**Choix : YOLO26n, comparé à YOLO11n et YOLOv8n dans MLflow.** Le service tourne sur CPU : la vitesse est prioritaire. Selon [Ultralytics](https://www.ultralytics.com/news/ultralytics-redefines-state-of-the-art-vision-ai-with-yolo26), la version Nano de YOLO26 est jusqu'à 43 % plus rapide sur CPU et supprime l'étape NMS. Le modèle qui obtient la meilleure erreur de comptage tout en tenant la cible de 5 images/s est promu en production.

#### BE3. Suivi des véhicules (tracking)

Attribue un identifiant stable à chaque véhicule pour ne le compter qu'une fois.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **ByteTrack** | Rapide, robuste aux détections de faible confiance, intégré à Ultralytics | Pas de réidentification par l'apparence | **Retenu** |
| BoT-SORT | Plus robuste aux mouvements de caméra | Plus lent | Plan B |
| DeepSORT | Réidentification par apparence | Réseau supplémentaire à faire tourner, trop lent sur CPU | Non |

**Choix : ByteTrack.** Avec une caméra fixe, la réidentification par apparence apporte peu, et ByteTrack s'active en un paramètre dans Ultralytics.

#### BE4. Logique de comptage

Compte les véhicules qui franchissent la ligne virtuelle, par classe et par sens.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **LineZone de la bibliothèque supervision** | Comptage entrée/sortie fiable et testé, annotations visuelles fournies | Dépendance supplémentaire | **Retenu** |
| Code maison (franchissement du centre de la boîte) | Contrôle total, pédagogique | Risque de bugs sur les cas limites (véhicule arrêté sur la ligne) | Pour les tests unitaires |
| ObjectCounter d'Ultralytics | Tout-en-un | Moins flexible pour extraire les comptes par classe et les exposer dans l'API | Non |

**Choix : supervision LineZone.** Il est fiable et laisse le code de l'équipe se concentrer sur l'agrégation par classe ; un petit module maison sert de référence dans les tests unitaires.

#### BE5. Authentification et autorisation

Protège tous les endpoints métier et distingue utilisateur et administrateur.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **JWT (OAuth2 password flow de FastAPI) + bcrypt** | Standard, expiration des jetons, rôles intégrables dans le jeton | Gestion des comptes à coder | **Retenu** |
| Clé API dans l'en-tête | Très simple | Pas d'expiration ni de rôles, clé à transmettre à chaque utilisateur | Pour les appels machine à machine |
| Fournisseur externe (Keycloak, Auth0) | Sécurité de niveau entreprise | Configuration lourde, service supplémentaire | Non |

**Choix : JWT.** C'est la solution standard démontrable en soutenance (401 sans jeton, 403 sans rôle admin), sans service externe.

#### BE6. Traitement asynchrone des vidéos

Une vidéo est traitée en arrière-plan pour ne pas bloquer l'API.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **BackgroundTasks de FastAPI + table des jobs en base** | Aucun service supplémentaire, suffisant pour quelques utilisateurs | Les jobs en cours sont perdus si le serveur redémarre | **Retenu** |
| Celery + Redis | File robuste, reprise sur erreur, plusieurs workers | Deux conteneurs de plus, configuration plus longue | Évolution prévue |
| RQ (Redis Queue) | Plus simple que Celery | Nécessite Redis, moins de fonctionnalités | Non |

**Choix : BackgroundTasks.** Le volume reste faible dans le cadre du projet ; la migration vers Celery est documentée comme perspective.

#### BE7. Base de données

Stocke utilisateurs, jobs, résultats de comptage et historique.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **SQLite + SQLAlchemy** | Un seul fichier, zéro configuration, parfait pour les tests | Écritures concurrentes limitées | **Retenu** |
| PostgreSQL | Robuste, multi-utilisateurs | Conteneur et sauvegardes à gérer | Cible en production |
| MongoDB | Stocke facilement des résultats JSON | Relations utilisateurs-jobs moins naturelles | Non |

**Choix : SQLite via SQLAlchemy.** L'ORM permet de passer à PostgreSQL en changeant une seule URL de connexion.

#### BE8. Stockage des fichiers (vidéos envoyées et annotées)

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **Volume Docker local + suppression automatique après 24 h** | Simple, gratuit, respecte la vie privée | Non partagé entre plusieurs serveurs | **Retenu** |
| MinIO (stockage compatible S3) | Même API que le cloud, évolutif | Conteneur supplémentaire | Non |
| Stockage cloud (S3, Google Cloud Storage) | Durable, partageable | Coût, comptes à créer | Non |

**Choix : volume local avec purge.** Il suffit pour un seul serveur et la suppression automatique limite la conservation de données personnelles.

#### BE9. Protection de l'API (débit et fichiers)

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **slowapi + validation du type, de la taille et de la durée des fichiers** | S'intègre en décorateur FastAPI, sans service externe | Limites stockées en mémoire | **Retenu** |
| Limitation par Nginx | Très performant, avant même l'API | Configuration d'un proxy supplémentaire | Possible au déploiement |
| fastapi-limiter (Redis) | Limites partagées entre plusieurs instances | Nécessite Redis | Non |

**Choix : slowapi.** Il démontre la limitation de débit directement dans le code de l'API, testable avec pytest.

#### BE10. Chargement et version du modèle servi

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **Chargement depuis le MLflow Model Registry (version « Production »)** | Traçabilité complète, changement de modèle sans reconstruire l'image | Le serveur MLflow doit être joignable au démarrage | **Retenu** |
| Poids intégrés dans l'image Docker | Démarrage autonome | Une nouvelle image à chaque changement de modèle | Solution de repli |
| Serveur dédié (BentoML, Triton) | Performances et montée en charge | Complexité disproportionnée | Non |

**Choix : MLflow Model Registry.** Il relie directement l'exigence MLflow au service : /health affiche la version réellement utilisée ; des poids locaux servent de repli si MLflow est indisponible.

#### BE11. Assistant RAG (bonus)

Quatre briques à choisir : l'orchestration, la base vectorielle et le modèle de langage.

| Brique | Option 1 | Option 2 | Option 3 | Choix |
| --- | --- | --- | --- | --- |
| Architecture | RAG classique : simple, citations imprécises | **RAG hybride structuré** : citations exactes, 1 appel au LLM | RAG agentique : puissant mais jusqu'à 3,6 fois plus coûteux | **RAG hybride (voir 7.5)** |
| Découpage | Taille fixe : facile, coupe les articles | **Par article** : respecte la structure de la loi | Sémantique : coûteux, gain incertain | **Par article** |
| Base vectorielle | **Qdrant** : recherche hybride et fusion RRF natives, open source, conteneur Docker | ChromaDB : très simple, mais recherche hybride orientée version cloud | FAISS : très rapide, mais ni BM25 ni métadonnées | **Qdrant** |
| Embeddings | **BGE-M3** : dense + mots-clés, 100+ langues dont français et arabe | multilingual-e5-small : léger, dense seulement | Embeddings payants via API : précis mais coûteux | **BGE-M3** |
| Reranking | **bge-reranker-v2-m3** : multilingue, open source, CPU | Pas de reranking : plus rapide, moins précis | Reranker via API : précis mais payant | **bge-reranker-v2-m3** |
| Orchestration | **LangChain** : très répandu, intégrations Qdrant et rerankers | LlamaIndex : spécialisé RAG, moins d'exemples en français | Code maison : léger mais tout à écrire | **LangChain** |
| Modèle de langage | **LLM via API (ex. Mistral AI)** : bon en français, aucun GPU | Ollama local : gratuit et privé, au moins 8 Go de RAM | Petit modèle Hugging Face sur CPU : réponses médiocres | **API**, Ollama en repli |

**Choix : RAG hybride structuré, avec Qdrant, BGE-M3, bge-reranker-v2-m3, LangChain et un LLM via API.** Cette combinaison tourne sur un serveur sans GPU, gère le français et l'arabe, et garantit que chaque réponse cite un article précis. La comparaison détaillée des trois architectures et la justification du choix sont en section 7.

#### BE12. Accélération de l'inférence sur CPU

Le serveur n'a pas de GPU : le format du modèle exporté pèse directement sur le temps de traitement des vidéos.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **Export OpenVINO (Intel)** | Export en une ligne avec Ultralytics, optimisé pour les processeurs Intel, gains importants mesurés par Ultralytics | Gain plus faible sur processeurs AMD ou ARM | **Retenu** |
| Export ONNX + ONNX Runtime | Portable sur tous les processeurs | Gain généralement plus modeste qu'OpenVINO sur Intel | Plan B |
| PyTorch sans export | Aucun travail supplémentaire | Le plus lent sur CPU | Référence de mesure |

**Choix : OpenVINO.** Sur les processeurs Intel testés par [Ultralytics](https://docs.ultralytics.com/integrations/openvino), YOLO26n passe d'environ 27 à 33 ms par image avec PyTorch à 3 à 9 ms avec OpenVINO. Le gain réel sera mesuré sur le serveur du projet et enregistré dans MLflow ; si le processeur n'est pas Intel, l'équipe bascule sur ONNX Runtime.

#### BE13. Transcription de la voix en texte (bonus)

Transformer la question enregistrée en texte, avant de l'envoyer à l'assistant RAG comme une question écrite.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **faster-whisper, modèle « small », sur le serveur** | Très bon en français, gratuit et open source, tourne sur CPU (int8) ; l'audio ne quitte pas le serveur ; paramètres suivis dans MLflow | Quelques secondes d'attente sur CPU, environ 1 Go de RAM en plus | **Retenu** |
| API de transcription payante (OpenAI, Mistral…) | Très précise, rien à héberger | Payante ; audio envoyé à un tiers ; dépend du réseau | Non |
| Vosk | Très léger, hors ligne | Précision nettement plus faible en français ; vocabulaire juridique mal reconnu | Non |

**Choix : faster-whisper « small ».** C'est cohérent avec le reste du projet : un modèle open source, exécuté localement et mesuré. Le fichier audio est supprimé dès la transcription terminée ; seul le texte est renvoyé.

#### BE14. Vitesse estimée des véhicules (extension facultative)

Donner une vitesse approximative par véhicule et par classe, à partir des trajectoires déjà produites par ByteTrack (BE3). La caméra étant fixe, chaque véhicule suivi laisse une suite de positions dans l'image : il suffit de convertir ce déplacement en distance réelle.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **Calibration par homographie (4 points au sol), avec repli sur une vitesse relative** | Vitesse en km/h quand la route est calibrée (4 coins d'une voie + sa largeur, 3,5 m par défaut) ; outil existant dans supervision (transformation de perspective) ; sans calibration, l'application affiche une vitesse relative sans unité | Une étape de réglage en plus ; précision dépendante de la qualité de la calibration | **Retenu** |
| Deux lignes virtuelles séparées d'une distance connue | Très simple : vitesse = distance / temps entre les deux lignes | Il faut mesurer la distance réelle sur place ; une seule vitesse moyenne par passage | Non |
| Vitesse apparente seule (pixels par seconde) | Aucun réglage | Pas d'unité réelle ; dépend de la distance à la caméra (un véhicule lointain paraît lent) | Non, sauf comme repli |

**Choix : homographie sur 4 points, avec repli sur une vitesse relative.** Le résultat est toujours affiché comme une estimation (« ≈ 40 km/h »), par classe et en médiane, jamais comme une mesure officielle de radar. La marge d'erreur est mesurée sur quelques passages de vitesse connue et indiquée dans le rapport.

**Périmètre :** développée seulement après les exigences obligatoires et le RAG. La segmentation de la route et l'estimation de profondeur ne sont pas retenues : utiles pour une caméra embarquée (aide à la conduite), elles n'apportent presque rien au comptage avec une caméra fixe et seraient trop lentes sur CPU.

## 4. Exigences non fonctionnelles

Les cibles ci-dessous sont des valeurs de départ ; l'équipe les ajuste après les premières mesures et les justifie dans le rapport.

| Domaine | Exigence | Cible mesurable |
| --- | --- | --- |
| Performance modèle | Qualité de détection sur le jeu d'évaluation | mAP@0.5 ≥ 0,70 sur les 4 classes |
| Performance comptage | Écart entre comptage automatique et manuel | Erreur ≤ 10 % par vidéo de test |
| Temps de réponse | Image (640 px) sur CPU | ≤ 2 s par requête |
| Débit vidéo | Traitement d'une vidéo 720p sur CPU | ≥ 5 images/s (échantillonnage autorisé) |
| Sécurité | Authentification de tous les endpoints métier | JWT ou clé API, HTTPS en production |
| Sécurité | Validation des fichiers | Type MIME vérifié, taille ≤ 50 Mo, durée ≤ 2 min |
| Sécurité | Limitation de débit | ex. 30 requêtes/min par clé |
| Sécurité | Secrets | Jamais dans le code : variables d'environnement / `.env` hors Git |
| Fiabilité | Gestion des erreurs | Codes HTTP explicites (400, 401, 413, 422, 500) et messages clairs |
| Observabilité | Journalisation | Logs structurés (requête, durée, version du modèle), sans données personnelles |
| Qualité code | Lisibilité et style | PEP 8, `ruff`/`black`, typage avec Pydantic |
| Tests | Couverture | ≥ 70 % du code de l'API |
| Portabilité | Exécution | `docker compose up` lance tout le système |
| Reproductibilité | Expériences et données | Chaque modèle traçable dans MLflow ; données versionnées avec DVC |
| Confidentialité | Vie privée | Pas de stockage des visages ni des plaques ; suppression des médias après traitement |

## 5. Architecture technique

L'architecture est découpée en services conteneurisés : l'interface n'appelle que l'API, et l'API est la seule à accéder au modèle et à l'assistant RAG.

*Diagram: Chaque requête passe par l’API sécurisée avant d’atteindre le modèle (schéma détaillé · fonctionnalités, flux de données et architecture complète)*

Architecture complète : présentation, API, traitement, données, MLOps et déploiement\
Utilisateur · navigateur\
Interface React + Tailwind CSS (5 pages) · Connexion · Analyse · Résultats · Historique · Assistant\
capture d’extraits\
«service externe» · API 511NY · caméras de trafic · État de New York\
HTTPS + jeton JWT\
API FastAPI · documentation OpenAPI sur /docs · Sécurité · JWT + bcrypt, rôles · slowapi, contrôle des fichiers · Endpoints · /detect · /count · /jobs · /history · /cameras · /rag/ask · Gestion des jobs · BackgroundTasks · état : en attente → terminé\
question\
lance le comptage\
lit / écrit\
Assistant RAG (bonus) · 1. recherche hybride BM25 + vecteurs (Qdrant) · 2. reranking bge-reranker-v2-m3 + seuil · 3. réponse du LLM, citations vérifiées\
Stockage · SQLite · utilisateurs, jobs · Volume fichiers · vidéos, purge 24 h\
enregistre résultats et vidéo\
Pipeline de comptage (exécuté en tâche de fond) · Décodage · OpenCV · Détection · YOLO26n · Suivi · ByteTrack · Comptage · LineZone · Encodage · MP4 H.264\
fournit le modèle « Production »\
Chaîne MLOps : données et modèles · DVC · UA-DETRAC, vidéos, corpus · versionnés à distance · Évaluation · mAP, erreur de comptage, FPS · YOLO26n, YOLO11n, YOLOv8n · MLflow · suivi des expériences · registre « Production »\
Intégration et déploiement continus (livre tous les services) · GitHub Actions · lint + tests pytest · build des images · Registre d’images · Docker Hub ou GHCR · images versionnées · Serveur · docker compose up -d · vérification /health

Lecture du schéma, de haut en bas : l'utilisateur agit dans l'une des cinq pages de l'application React ; chaque appel part vers l'API avec son jeton JWT. L'API vérifie les droits et le fichier, puis soit interroge l'assistant RAG, soit crée un job qui exécute le pipeline (décodage, détection, suivi, comptage, encodage) en tâche de fond. Les résultats et la vidéo annotée sont enregistrés dans le stockage, d'où l'interface les relit. Pour la fonctionnalité F12, l'API appelle aussi le service externe 511NY afin de capturer un extrait de caméra. En dessous, la chaîne MLOps fournit le modèle « Production » évalué et versionné, et la chaîne CI/CD teste puis déploie tous les services.

### 5.1 Stack technique

| Couche | Technologie retenue | Alternative |
| --- | --- | --- |
| Langage | Python 3.11 (backend), TypeScript (frontend) | – |
| Détection | Ultralytics YOLO26n (COCO), export OpenVINO | YOLO11n, YOLOv8n |
| Suivi | ByteTrack (intégré à Ultralytics) | BoT-SORT, librairie `supervision` |
| Vidéo | OpenCV | FFmpeg |
| API | FastAPI + Uvicorn, Pydantic | Flask |
| Sécurité | JWT (`python-jose`), bcrypt, `slowapi` | Clé API simple |
| Interface | React + TypeScript, Vite, Tailwind CSS, shadcn/ui | Streamlit, Reflex |
| Base de données | SQLite (historique, utilisateurs) | PostgreSQL |
| Suivi d'expériences | MLflow Tracking + Model Registry | – |
| Versionnage données | DVC + stockage distant | – |
| Tests | pytest, TestClient, Vitest, React Testing Library, Bruno (tests d'API), `pytest-cov` | Locust (charge) |
| Conteneurs | Docker, Docker Compose | – |
| CI/CD | GitHub Actions | GitLab CI |
| RAG (bonus) | LangChain, Qdrant (recherche hybride), BGE-M3, bge-reranker-v2-m3, LLM via API (voir 7.6) | FAISS, Ollama |
| Hébergement | VM cloud ou Render / Hugging Face Spaces | Serveur de l'école |

### 5.2 Diagramme de classes

Le diagramme de classes UML décrit la structure du code backend. La classe centrale est **CountingJob** : elle relie l'utilisateur qui lance le comptage, le média traité, la version du modèle utilisée et le résultat produit.

*Diagram: CountingJob relie l’utilisateur, le média, le modèle et le résultat (diagramme de classes · 13 classes, 2 énumérations)*

Entités à gauche et au centre, services de traitement à droite ; en haut, la capture des caméras 511NY\
TrafficCamera · - id : str · - roadway : str · - latitude, longitude : float · - video\_url : str · - is\_enabled : bool · + is\_available() : bool\
CameraFeedService · - api\_key : env NY511\_API\_KEY · - cache\_ttl\_s : int · + list\_cameras() : list · + capture(camera\_id) : MediaFile\
\*\
1\
liste\
«crée»\
1\
\*\
1\
\*\
1\
1..\*\
\*\
1\
1\
1\
0..1\
\*\
1\
lance\
pose\
cite\
extrait de\
traité par\
produit\
utilise\
contient\
User · - id : int · - email : str · - password\_hash : str · - role : Role · - is\_active : bool · + verify\_password(pwd) : bool · + has\_role(role) : bool\
MediaFile · - id : int · - filename : str · - media\_type : str · - size\_mb : float · - duration\_s : float · - expires\_at : datetime · + validate() : bool · + purge()\
ModelVersion · - name : str · - version : str · - stage : str · - map50 : float · - count\_error : float · - fps : float · + is\_production() : bool\
RagQuery · - id : int · - question : str · - answer : str · - created\_at : datetime · + retrieve(question) : list · + generate(passages) : str\
CountingJob · - id : int · - status : JobStatus · - line : (x1, y1, x2, y2) · - confidence : float · - classes : list\[str\] · - created\_at : datetime · + start() · + update\_status(status)\
CountingPipeline · - detector : VehicleDetector · - counter : LineCounter · + run(media, job) : CountResult · + encode\_video(frames)\
Source · - document : str · - article : str · - excerpt : str · - rerank\_score : float\
CountResult · - counts\_by\_class : dict · - count\_in : int · - count\_out : int · - total : int · - processing\_time\_s : float · - annotated\_path : str · + to\_csv() : str · + to\_json() : dict\
VehicleDetector · - model : ModelVersion · - format : str (OpenVINO) · - conf\_threshold : float · + load(model) · + detect(frame) : list\
CorpusDocument · - id : int · - title : str · - version : str · - indexed\_at : datetime · + split\_by\_article() : list\
«enumeration» · Role · USER · ADMIN\
«enumeration» · JobStatus · PENDING · RUNNING · DONE · FAILED\
LineCounter · - line : (x1, y1, x2, y2) · - count\_in : int · - count\_out : int · + update(tracks) · + reset()

En haut : la capture des caméras 511NY (F12). Colonne de gauche : l'utilisateur et l'assistant RAG (bonus). Colonne centrale : le comptage et ses données. Colonne de droite : le modèle et les services de traitement. Les attributs précédés de « - » sont privés, les méthodes précédées de « + » sont publiques.

#### Description des classes

Les classes se répartissent en trois groupes : les **entités** enregistrées en base (SQLAlchemy), les **services** qui exécutent le traitement, et les **énumérations** qui fixent les valeurs autorisées.

| Classe | Groupe | Rôle | Points clés |
| --- | --- | --- | --- |
| User | Entité | Compte d'un utilisateur ou d'un administrateur | Mot de passe haché avec bcrypt ; le rôle (Role) distingue utilisateur et administrateur |
| MediaFile | Entité | Image ou vidéo téléversée | validate() contrôle le type, la taille (50 Mo) et la durée (2 min) ; purge() la supprime après 24 h |
| CountingJob | Entité centrale | Une demande de comptage et ses réglages | Contient la ligne de comptage, le seuil et les classes ; son état suit JobStatus |
| CountResult | Entité | Résultat d'un comptage | Comptes par classe et par sens, durée de traitement, chemin de la vidéo annotée ; export CSV et JSON |
| ModelVersion | Entité (miroir du registre MLflow) | Version du modèle utilisée pour un comptage | Garde les métriques (mAP, erreur de comptage, FPS) pour la traçabilité |
| RagQuery | Entité (bonus) | Une question posée à l'assistant et sa réponse | retrieve() fait la recherche hybride et le reranking ; generate() appelle le service LLM et vérifie les citations |
| Source | Entité (bonus) | Un passage cité dans une réponse | Document, article et extrait, avec un score de pertinence |
| CorpusDocument | Entité (bonus) | Un texte du corpus réglementaire | Version et date d'indexation, réindexé par l'administrateur |
| CountingPipeline | Service | Orchestre le traitement d'une vidéo | run() enchaîne décodage, détection, suivi, comptage et encodage |
| VehicleDetector | Service | Charge et exécute le modèle YOLO26n | Modèle exporté en OpenVINO ; detect() renvoie les boîtes d'une image |
| LineCounter | Service | Compte les franchissements de la ligne | Basé sur LineZone (supervision) ; reçoit les véhicules suivis par ByteTrack |
| Role, JobStatus | Énumérations | Valeurs autorisées | Role : USER, ADMIN ; JobStatus : PENDING, RUNNING, DONE, FAILED |
| TrafficCamera | Entité (données 511NY) | Une caméra de trafic disponible | Route, position, adresse du flux vidéo ; is\_available() vérifie qu'elle est en service |
| CameraFeedService | Service | Dialogue avec l'API 511NY | list\_cameras() avec cache d'une heure ; capture() enregistre un extrait et crée un MediaFile ; clé lue dans NY511\_API\_KEY |

**Les relations, en clair :**

- **Association** (trait plein) : un utilisateur **lance** plusieurs comptages et **pose** plusieurs questions ; chaque comptage **traite** un média et **utilise** une version de modèle.
- **Composition** (losange plein) : un résultat n'existe pas sans son comptage. De même, le pipeline **contient** son détecteur et son compteur : ils naissent et disparaissent avec lui.
- **Dépendance** (flèche en pointillés) : le pipeline **exécute** un comptage sans le posséder ; il lit ses réglages et lui rend un résultat.
- **Multiplicités** : « 1 » = exactement un, « \* » = zéro ou plusieurs, « 0..1 » = zéro ou un (le résultat n'existe qu'une fois le job terminé), « 1..\* » = au moins un (chaque réponse cite au moins une source).

### 5.3 Diagramme de séquence : lancer un comptage vidéo

Ce diagramme montre, dans l'ordre chronologique, les messages échangés quand un utilisateur lance le comptage d'une vidéo (UC2). Le point clé : l'API répond immédiatement avec un numéro de job, puis le traitement long se fait en tâche de fond pendant que l'interface interroge régulièrement son état.

*Diagram: La vidéo est comptée en tâche de fond pendant que l’interface suit son état (diagramme de séquence · scénario « Lancer un comptage vidéo » (UC2))*

alt\
par\
loop\
&#91;requête invalide\]\
&#91;requête valide\]\
&#91;traitement en tâche de fond\]\
&#91;chaque image\]\
&#91;toutes les 2 s, jusqu’à DONE\]\
Utilisateur · navigateur\
Interface · React\
API · FastAPI\
Pipeline · YOLO26n\
Base · SQLite\
Volume · fichiers\
1\. dépose la vidéo\
2\. POST /count/video\
JWT, ligne, seuil\
401 / 413 / 422\
message d’erreur\
3\. enregistre la vidéo\
4\. crée le job (PENDING)\
5\. 202 + job\_id\
6\. run(media, job)\
7\. statut RUNNING\
8\. analyse\
9\. vidéo annotée\
10\. résultat + DONE\
11\. GET /jobs/:id\
12\. lit le statut\
13\. statut + résultats\
14\. affiche résultats

**Lecture du diagramme, étape par étape :**

1. L'utilisateur dépose sa vidéo et place la ligne de comptage dans l'interface React.
2. L'interface envoie la requête `POST /v1/count/video` à l'API, avec le jeton JWT, la ligne et le seuil de confiance.
3. **Fragment « alt » (alternative)** : si le jeton est absent ou expiré (401), le fichier trop gros (413) ou invalide (422), l'API refuse et l'interface affiche un message d'erreur. Sinon, l'API enregistre la vidéo dans le volume de fichiers, crée le job avec le statut PENDING dans SQLite, et renvoie aussitôt `202 Accepted` avec le numéro du job.
4. **Fragment « par » (en parallèle)** : deux choses se déroulent en même temps.
   - **Traitement** : l'API lance le pipeline en tâche de fond (message asynchrone, flèche ouverte). Le pipeline passe le job en RUNNING, puis, dans le **fragment « loop »**, analyse chaque image : détection avec YOLO26n, suivi avec ByteTrack, comptage avec LineZone. À la fin, il enregistre la vidéo annotée et écrit le résultat avec le statut DONE.
   - **Suivi** : toutes les 2 secondes, l'interface appelle `GET /v1/jobs/{id}` ; l'API lit le statut dans SQLite et le renvoie, avec les résultats une fois le job terminé.
5. Quand le statut est DONE, l'interface affiche les compteurs, les graphiques et la vidéo annotée.

**Notation :** flèche pleine = appel synchrone (l'appelant attend la réponse) ; flèche ouverte en trait plein = appel asynchrone (l'appelant n'attend pas) ; flèche en pointillés = réponse. Les lignes verticales en pointillés sont les lignes de vie des participants.

## 6. Exigences obligatoires détaillées

Chaque exigence obligatoire de l'enseignant correspond ci-dessous à un livrable vérifiable.

### 6.1 Modèle de ML

- **Modèle** : YOLO26 pré-entraîné sur COCO (dernière génération Ultralytics, sans NMS), variante *n* ou *s*, exportée au format OpenVINO pour accélérer l'inférence sur CPU.
- **Filtrage** : seules les classes car (2), motorcycle (3), bus (5) et truck (7) sont conservées.
- **Suivi** : ByteTrack attribue un identifiant unique à chaque véhicule entre les images.
- **Comptage** : un véhicule est compté une seule fois quand le centre de sa boîte franchit la ligne virtuelle ; le sens est déduit de sa trajectoire.
- **Comparaison** : au moins 2 variantes (ex. YOLO26n, YOLO11n et YOLOv8n, ou 2 seuils de confiance) comparées sur mAP, erreur de comptage et vitesse ; la meilleure est promue.

### 6.2 API documentée et sécurisée

- Framework **FastAPI** ; documentation automatique OpenAPI accessible sur `/docs` (Swagger) et `/redoc`, avec exemples de requêtes et réponses.
- Schémas d'entrée et de sortie validés par **Pydantic**.
- Authentification **JWT** (ou clé API dans l'en-tête `X-API-Key`), mots de passe hachés (bcrypt).
- CORS restreint au domaine de l'interface, limitation de débit (`slowapi`), validation stricte des fichiers.
- Traitements vidéo longs exécutés en tâche de fond (BackgroundTasks, ou Celery + Redis si le temps le permet).

### 6.3 Interface utilisateur

- **React + TypeScript + Tailwind CSS**, avec les composants shadcn/ui (voir FE1 à FE12).
- Écrans : connexion, nouvelle analyse en 3 étapes (média, ligne et réglages, comptage), caméras 511NY, résultats vidéo et image, historique, assistant RAG avec voix (bonus), accès refusé (403), et pour l'administrateur : comptes, corpus RAG, supervision. Les maquettes sont présentées ci-dessous.
- L'interface consomme uniquement l'API : aucune logique ML dans le front.
- Design responsive (ordinateur et mobile) et accessible : contrastes suffisants, navigation au clavier, libellés sur tous les champs.

#### Maquettes de l'interface : système visuel

Les maquettes couvrent les deux acteurs qui se connectent à l'application, l'utilisateur et l'administrateur, soit 15 écrans. L'ingénieur ML et les acteurs système n'ont pas d'écran : leur travail apparaît dans la page Supervision. Les maquettes sont cliquables dans la [maquette interactive](https://claude.ai/artifact/1wgBqdJGa7ohNWneiU62ii) (états d'erreur, de chargement, thème Nuit, animations). Elles reprennent la première maquette de l'équipe et l'améliorent avec les règles de design du dépôt ceorkm/mobile-app-ui-design.

| Élément | Choix | Pourquoi |
| --- | --- | --- |
| Police | Overpass pour le texte, Overpass Mono pour les chiffres | Une seule famille de police ; inspirée des panneaux routiers (Highway Gothic) ; chiffres alignés dans les tableaux |
| Couleurs | Fond gris très clair, cartes blanches, texte bleu nuit, jaune « voie » #FFC531 pour l'action principale | Règle 60/30/10 : un seul bouton jaune par écran, donc l'action à faire se voit tout de suite |
| Couleurs par classe | Voiture bleu, moto vert, bus orange, camion violet | Même code partout : vidéo annotée, tuiles, graphiques, tableaux |
| Thèmes | Jour et Nuit | Confort de lecture ; la vidéo reste toujours sur fond sombre |
| Tailles de texte | 13, 15 et 24 px, plus les grands chiffres en mono | Hiérarchie par la taille, le poids et la couleur, pas par le gras partout |
| Mise en page | Barre latérale fixe, en-tête compact avec fil d'Ariane, grille de 8 px, cartes arrondies à 16 px | Le contenu commence haut ; on sait toujours où l'on est |
| États prévus | Vide, chargement (squelettes), erreur, succès | Aucun écran blanc ni message technique pour l'utilisateur |
| Accessibilité | Zones cliquables d'au moins 44 px, contrastes suffisants, libellés sur tous les champs, animations coupées si « réduire les animations » est actif | Voir aussi FE14 |

#### Écrans de l'utilisateur

**0 · Connexion (UC1).** Une seule page pour l'utilisateur et l'administrateur : le rôle vient du compte, pas de l'écran.

*Image: Maquette : page de connexion*

**1 · Nouvelle analyse, étape 1 : média (UC2, UC3).** Dépôt d'une vidéo ou d'une image, réutilisation d'un fichier récent ou choix d'une caméra 511NY.

*Image: Maquette : nouvelle analyse, choix du média*

**1b · Caméras 511NY (UC17).** Liste filtrable des caméras, événements signalés (travaux, accident, neige) et durée de l'extrait à capturer.

*Image: Maquette : caméras 511NY*

**2 · Ligne et réglages (UC4).** Ligne de comptage déplaçable, sens 1 et sens 2, seuil de confiance en trois choix, classes à compter.

*Image: Maquette : ligne de comptage et réglages*

**3 · Comptage en cours (UC5).** Avancement, étapes du traitement et premiers chiffres ; l'utilisateur peut quitter la page.

*Image: Maquette : comptage en cours*

**4 · Résultats vidéo (UC6, UC7).** Total, comptes par classe et par sens, vidéo annotée, passages dans le temps, export CSV ou JSON, lien vers l'assistant.

*Image: Maquette : résultats d'une vidéo*

**4b · Résultat image (UC6).** Véhicules visibles et tableau des détections ; une ligne du tableau met sa boîte en évidence.

*Image: Maquette : résultat d'une image*

**5 · Historique (UC8).** Indicateurs du mois, filtres par type, statuts (terminé, échec, vidéo purgée après 24 h).

*Image: Maquette : historique des analyses*

**6 · Assistant réglementaire (UC9, UC18).** Réponses avec sources numérotées, abstention quand aucune source n'est assez pertinente, micro et lecture vocale.

*Image: Maquette : assistant réglementaire*

**7 · Accès refusé (403).** Ce que voit un utilisateur qui ouvre une page réservée à l'administrateur.

*Image: Maquette : accès refusé*

#### Écrans de l'administrateur

**A1 · Gérer les comptes (UC10).** Création, désactivation et rôles des comptes.

*Image: Maquette : gestion des comptes*

**A2 · Gérer le corpus RAG (UC11).** Documents, réindexation en cours, qualité mesurée de l'assistant (RAGAS).

*Image: Maquette : corpus réglementaire*

**A3 · Superviser le service (UC12, UC15, UC16).** État des services, jobs par heure, modèles du registre MLflow, journaux d'erreurs.

*Image: Maquette : supervision du service*

#### Version mobile et thème Nuit

**8 · Mobile.** Les mêmes écrans adaptés au téléphone, avec une barre d'onglets en bas, à portée du pouce.

*Image: Maquette : version mobile*

**Thème Nuit.** Exemple sur la page Résultats : mêmes couleurs de classe, version plus claire pour rester lisible sur fond sombre.

*Image: Maquette : résultats en thème Nuit*

*Les chiffres des maquettes sont des exemples de mise en page, pas des valeurs mesurées.*

### 6.4 Tests

| Type | Contenu | Outil |
| --- | --- | --- |
| Unitaires | Logique de comptage (franchissement de ligne, sens), filtrage des classes, validation des fichiers | pytest |
| API | Chaque endpoint : cas nominal, 401 sans jeton, 413 fichier trop gros, 422 format invalide | pytest + TestClient |
| Modèle | Non-régression : sur une vidéo de référence, le comptage reste dans la marge attendue | pytest |
| Intégration | Parcours complet image → API → résultat dans les conteneurs | pytest / script |
| Charge (optionnel) | Temps de réponse sous plusieurs requêtes simultanées | Locust |
| Frontend | Composants, formulaires et pages avec des réponses d'API simulées | Vitest + React Testing Library |
| Parcours API (manuel et CI) | Connexion, envoi de vidéo, suivi du job, question au RAG, cas d'erreur 401 et 413 | Bruno + bru CLI |

Les tests tournent automatiquement à chaque push via **GitHub Actions** (lint + tests + build Docker).

#### Tests manuels et d'intégration de l'API : choix de l'outil

En plus des tests pytest, l'équipe utilise un client d'API pour tester les parcours complets à la main (connexion, envoi d'une vidéo, suivi du job, question au RAG) et les rejouer en un clic.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| **Bruno** | Open source (licence MIT), gratuit pour toute l'équipe, sans compte ni cloud ; collections enregistrées comme fichiers texte dans le dépôt Git ; secrets chiffrés en local ; CLI `bru run` pour GitHub Actions ; importe une spécification OpenAPI | Moins connu que Postman ; pas de collaboration en ligne intégrée | **Retenu** |
| Postman | Très répandu, nombreux tutoriels, Newman pour la CI | Depuis mars 2026, la version gratuite est limitée à un seul utilisateur, sans équipe ; collections stockées dans le cloud Postman | Non |
| Swagger UI (`/docs` de FastAPI) | Déjà inclus, aucune installation | Pas d'enchaînement de requêtes, pas de tests automatisés, rien à versionner | Complément pour l'exploration rapide |

**Choix : Bruno.** Quatre raisons :

1. **Gratuit pour toute l'équipe** : la version gratuite de Postman est limitée à un seul utilisateur depuis mars 2026 ([Postman](https://learning.postman.com/docs/billing/about-plans)), alors que Bruno est entièrement open source ([Bruno](https://blog.usebruno.com/bruno-tutorial)).
2. **Versionné avec le code** : chaque requête est un fichier texte dans le dossier `api-tests/` du dépôt ; les modifications se relisent dans les pull requests, comme le reste du projet.
3. **Clés protégées** : les variables secrètes (jeton JWT, clé 511NY) restent chiffrées sur la machine de chaque membre et ne sont jamais écrites dans les fichiers versionnés.
4. **Automatisable** : la commande `bru run` exécute la collection dans GitHub Actions après le démarrage des conteneurs et produit un rapport JUnit ; un test qui échoue bloque le pipeline.

**Mise en place :** la collection de départ est générée en important la spécification OpenAPI de FastAPI (`/openapi.json`), puis complétée avec des assertions (codes 200, 202, 401, 413 ; présence de `job_id` ; sources dans les réponses du RAG). Un script récupère le jeton JWT à la connexion et l'ajoute automatiquement aux requêtes suivantes. Bruno complète pytest sans le remplacer : les tests unitaires et d'API notés restent écrits en Python.

### 6.5 Docker

- Un `Dockerfile` par service (API, interface, et RAG si présent), images basées sur `python:3.11-slim`, build multi-étapes.
- Un `docker-compose.yml` qui lance API, interface, serveur MLflow et, au besoin, Redis et la base vectorielle.
- Utilisateur non-root dans les conteneurs, `healthcheck` sur l'API, poids du modèle montés en volume ou récupérés depuis MLflow.

Pour l'interface React, le Dockerfile fait un build en deux étapes : une image Node 20 compile le projet (npm run build), puis une image Nginx légère sert les fichiers statiques et redirige les appels /api vers le conteneur FastAPI.

### 6.6 MLflow et DVC

- **MLflow Tracking** : chaque expérience enregistre paramètres (modèle, seuil, taille d'image, tracker), métriques (mAP, précision, rappel, erreur de comptage, FPS) et artefacts (vidéos annotées, matrices de confusion).
- **MLflow Model Registry** : le modèle retenu est enregistré et promu (*Staging* → *Production*) ; l'API charge la version *Production*.
- **DVC** : versionne le jeu d'évaluation, les vidéos de test et le corpus RAG, avec un stockage distant (Google Drive, S3 ou dossier partagé).
- Pipeline `dvc.yaml` : préparation des données → évaluation → enregistrement dans MLflow, relançable avec `dvc repro`.

### 6.7 Procédure de déploiement

1. Push sur la branche `main` → GitHub Actions exécute lint et tests.
2. Si les tests passent, construction des images Docker et publication sur un registre (Docker Hub ou GitHub Container Registry).
3. Sur le serveur cible (VM cloud, Render, Railway ou Hugging Face Spaces), récupération des images et lancement via `docker compose pull && docker compose up -d`.
4. Variables d'environnement et secrets configurés sur le serveur, jamais dans le dépôt.
5. Vérification post-déploiement : appel de `/health` et d'un test de fumée sur une image de référence.
6. Retour arrière documenté : redéployer le tag d'image précédent.

La procédure est rédigée pas à pas dans un fichier `DEPLOYMENT.md` du dépôt.

### 6.8 Rapport

Le rapport final (≈ 20 à 30 pages) couvre : contexte et objectifs, état de l'art YOLO et suivi multi-objets, données, méthodologie de comptage, expériences MLflow et résultats, architecture, sécurité, tests, déploiement, partie RAG, limites et perspectives.

## 7. Option bonus : assistant RAG « Réglementation de la circulation »

L'assistant répond en langage naturel aux questions sur le code de la route et cite systématiquement les passages utilisés ; il vise le bonus de +2 points.

**Exemples de questions** : « Quelle est la vitesse maximale autorisée en agglomération ? », « Un camion peut-il circuler sur la voie de gauche ? », « Que dit la réglementation sur les motos en interfile ? ».

### 7.1 Contraintes qui guident l'architecture

Le choix d'une architecture RAG dépend d'abord de la nature des documents et des conditions d'exécution. Six contraintes ont été retenues pour comparer les approches.

| Contrainte | Conséquence pour le RAG |
| --- | --- |
| **Corpus juridique structuré** : la loi 52-05 et ses décrets sont découpés en titres, chapitres et articles numérotés | Il faut retrouver l'article exact et pouvoir le citer par son numéro |
| **Vocabulaire précis** : « agglomération », « poids lourd », « catégorie C », chiffres et numéros d'articles | La recherche par sens seule (vecteurs) rate souvent les termes exacts ; une recherche par mots-clés est utile |
| **Questions en français, parfois mêlées d'arabe ou de darija** | Les embeddings doivent être multilingues |
| **Réponse avec sources obligatoire** (exigence du bonus) | Chaque phrase de la réponse doit pouvoir être reliée à un passage ; l'assistant doit savoir dire « je ne sais pas » |
| **Serveur sans GPU, budget nul** | Modèles d'embedding et de reranking légers, appels au LLM limités |
| **Évaluation attendue par l'encadrant** | L'architecture doit être mesurable (métriques de recherche et de réponse) et comparable à une version de base |

Remarque : quand une base documentaire fait moins d'environ 200 000 tokens, [Anthropic](https://www.anthropic.com/engineering/contextual-retrieval) recommande parfois de tout mettre directement dans la requête au LLM plutôt que de faire du RAG. Cette option est écartée ici : le corpus (loi et plusieurs décrets) grossira, le coût par question serait élevé, et le module demande explicitement un RAG avec sources.

### 7.2 Approche A : RAG classique (recherche vectorielle simple)

**Principe :** c'est la version « de base » enseignée dans la plupart des tutoriels. Les textes sont coupés en morceaux de taille fixe, chaque morceau est transformé en vecteur, et la question est comparée à ces vecteurs.

**Fonctionnement :**

1. **Indexation** : les PDF sont convertis en texte puis découpés en passages d'environ 500 tokens, avec un chevauchement de 50 tokens.
2. Chaque passage est encodé par un modèle d'embedding (ex. multilingual-e5) et stocké dans une base vectorielle (ChromaDB).
3. **Question** : la question est encodée avec le même modèle ; les 5 passages les plus proches (similarité cosinus) sont récupérés.
4. **Génération** : les passages sont placés dans la requête au LLM, qui rédige la réponse et cite ses sources.

**Points forts :**

- Très simple : quelques dizaines de lignes avec LangChain, réalisable en quelques jours.
- Rapide et peu coûteux : un seul appel au LLM par question.
- Sert de **référence** pour mesurer les gains des autres approches.

**Limites pour notre corpus :**

- **Les articles sont coupés au hasard** : un découpage fixe peut séparer le début et la fin d'un même article, ou mélanger deux articles dans un passage. La source citée devient imprécise. Une étude sur le code civil allemand montre que le découpage fixe donne le **plus mauvais rappel**, et que le découpage selon la structure de la loi (article ou paragraphe) donne le meilleur ([Chunking German Legal Code, 2026](https://arxiv.org/html/2605.19806)).
- **Les termes exacts sont mal retrouvés** : une question sur « l'article 85 » ou la « catégorie C » dépend de mots précis que la recherche vectorielle seule capte mal.
- **Aucun filtre de qualité** : les 5 passages sont envoyés au LLM même s'ils ne sont pas pertinents, ce qui favorise les réponses inventées.

**Verdict :** suffisant pour une démonstration, mais trop fragile pour un assistant juridique dont les citations doivent être exactes. Elle est conservée comme **version de référence** dans l'évaluation.

### 7.3 Approche B : RAG hybride structuré avec reranking

**Principe :** on garde un pipeline fixe et prévisible, mais on améliore chacune de ses étapes là où l'approche A échoue : le découpage respecte la structure de la loi, la recherche combine mots-clés et sens, puis un second modèle trie les résultats avant la génération.

**Fonctionnement :**

1. **Découpage par article** : chaque article de la loi 52-05 et des décrets devient un passage (un article trop long est coupé par alinéa). Le numéro d'article, le titre et le chapitre sont gardés en métadonnées.
2. **En-tête contextuel** : chaque passage reçoit une courte ligne d'en-tête du type « Loi 52-05 · Titre II · Chapitre 3 · Article 85 ». C'est une version simple et gratuite de la *contextual retrieval* d'Anthropic, qui ajoute à chaque passage le contexte du document : selon leurs tests, cela réduit de 49 % les échecs de recherche quand on l'associe à BM25, et de 67 % avec un reranking ([Anthropic](https://www.anthropic.com/engineering/contextual-retrieval)).
3. **Double encodage avec BGE-M3** : un seul modèle produit à la fois un vecteur dense (le sens) et un vecteur creux de mots-clés. Il couvre plus de 100 langues, dont le français et l'arabe, et accepte des textes jusqu'à 8 192 tokens ([BGE-M3, arXiv](https://web3.arxiv.org/abs/2402.03216)). Un index BM25 classique complète la recherche par mots-clés.
4. **Recherche hybride dans Qdrant** : la question lance en parallèle une recherche dense et une recherche par mots-clés ; les deux listes sont fusionnées par **Reciprocal Rank Fusion** (RRF), qui combine les rangs sans avoir à comparer des scores d'échelles différentes ([Qdrant](https://qdrant.tech/documentation/search-tuning/hybrid-search/)). On garde les 20 meilleurs passages.
5. **Reranking** : un cross-encoder multilingue (bge-reranker-v2-m3) lit chaque paire « question + passage » et attribue un score de pertinence précis. Seuls les 5 meilleurs passages sont conservés.
6. **Seuil d'abstention** : si le meilleur score de reranking est sous un seuil (fixé sur le jeu de validation), l'assistant répond qu'il ne trouve pas l'information dans le corpus, au lieu d'inventer.
7. **Génération contrainte** : les passages sont numérotés \[1\] à \[5\] dans la requête ; le LLM doit répondre uniquement à partir d'eux et citer chaque affirmation, par exemple « \[2\] ».
8. **Vérification des citations** : le backend vérifie que chaque numéro cité correspond bien à un passage fourni, puis remplace « \[2\] » par la référence complète (loi, article, extrait).

**Points forts :**

- **Citations exactes** : un passage = un article, donc la source affichée est toujours un article précis.
- **Meilleure recherche** : mots-clés pour les termes exacts, vecteurs pour les reformulations, reranking pour la précision finale.
- **Moins d'hallucinations** : le seuil d'abstention et la vérification des citations bloquent les réponses sans source.
- **Prévisible et peu coûteux** : un seul appel au LLM par question, comme l'approche A.
- **Fonctionne sur CPU** : BGE-M3 et le reranker tournent sans GPU ; l'indexation est faite une seule fois.

**Limites :**

- Plus de composants à intégrer et à tester (Qdrant, BGE-M3, reranker).
- Le découpage par article demande un script d'analyse adapté à la mise en page des PDF officiels.
- Le reranking ajoute du temps de réponse sur CPU, à mesurer ; si besoin, on réduit le nombre de candidats de 20 à 10.
- Une question qui combine plusieurs articles éloignés reste plus difficile qu'avec un agent.

### 7.4 Approche C : RAG agentique (l'agent planifie ses recherches)

**Principe :** au lieu d'un pipeline fixe, un LLM joue le rôle d'**agent**. Il décide lui-même quelles recherches lancer, lit les résultats, juge s'ils suffisent et recommence si besoin, avant de rédiger la réponse.

**Fonctionnement (par exemple avec LangGraph) :**

1. L'agent reçoit la question et une liste d'**outils** : chercher dans la loi 52-05, chercher dans les décrets, lire un article par son numéro, et même consulter les résultats d'un comptage de l'utilisateur.
2. Il **planifie** : par exemple, pour « Un camion de 20 tonnes peut-il traverser Casablanca à 14 h ? », il cherche d'abord la définition de poids lourd, puis la règle de circulation en agglomération.
3. Il **évalue** chaque résultat ; si l'information manque, il reformule la requête et cherche à nouveau, dans une limite fixée (ex. 3 itérations).
4. Il **rédige** la réponse finale en citant les articles utilisés.

**Points forts :**

- Gère bien les questions complexes qui nécessitent plusieurs articles (raisonnement en plusieurs étapes).
- Peut reformuler une question mal posée et combiner plusieurs sources ou outils.
- Approche très actuelle, valorisante à présenter.

**Limites :**

- **Coût et lenteur** : une étude comparative de janvier 2026 mesure, pour le RAG agentique, environ 2,7 fois plus de tokens en entrée, un temps de réponse multiplié par 1,5 et un coût jusqu'à 3,6 fois plus élevé qu'un RAG amélioré ([Ferrazzi et al., 2026](https://www.arxiv.org/pdf/2601.07711)).
- **Pas forcément meilleur** : la même étude conclut qu'aucune des deux approches n'est supérieure partout. Un pipeline amélioré avec reranking choisit mieux les documents qu'un agent (nDCG@10 moyen de 49,5 contre 43,9) ; l'agent ne l'emporte que pour reformuler les questions et comprendre l'intention.
- **Comportement moins prévisible** : le nombre d'appels au LLM varie d'une question à l'autre, ce qui complique les tests, le débogage et l'évaluation.
- **Dépend d'un LLM capable d'utiliser des outils** : un petit modèle local sur CPU fonctionne mal comme agent.

**Verdict :** puissant mais surdimensionné pour un corpus d'une seule loi et de ses décrets, avec un budget nul et un serveur sans GPU. À garder comme **perspective d'évolution**.

### 7.5 Comparaison et choix

| Critère | A · RAG classique | B · RAG hybride structuré | C · RAG agentique |
| --- | --- | --- | --- |
| Précision des citations (article exact) | Faible : passages coupés au hasard | **Élevée** : 1 passage = 1 article | Élevée |
| Recherche des termes exacts (numéros, catégories) | Faible : vecteurs seuls | **Élevée** : BM25 + vecteurs | Moyenne à élevée |
| Questions sur plusieurs articles | Faible | Moyenne | **Élevée** |
| Protection contre les réponses inventées | Faible | **Élevée** : seuil + vérification | Moyenne |
| Appels au LLM par question | 1 | **1** | 2 à 6, variable |
| Coût et temps de réponse | Très faibles | **Faibles** | Élevés (jusqu'à 3,6 fois le coût) |
| Fonctionne sur CPU sans GPU | Oui | **Oui** | Difficile avec un modèle local |
| Facilité d'évaluation et de test | Élevée | **Élevée** : pipeline déterministe | Faible : comportement variable |
| Effort de développement | 3 à 4 jours | **1,5 à 2 semaines** | 2 à 3 semaines |

**Choix : l'approche B, le RAG hybride structuré avec reranking.**

Voici pourquoi c'est le meilleur choix pour votre application :

1. **Elle répond exactement à l'exigence notée, « RAG avec sources ».** Comme chaque passage correspond à un article, la source affichée est toujours un article précis de la loi 52-05, et le backend vérifie chaque citation. L'approche A ne peut pas le garantir.
2. **Elle est adaptée à un texte juridique.** Les études récentes montrent que respecter la structure de la loi améliore la recherche ([Chunking German Legal Code](https://arxiv.org/html/2605.19806)), et que combiner mots-clés, contexte et reranking divise par trois les échecs de recherche par rapport à une recherche vectorielle simple ([Anthropic](https://www.anthropic.com/engineering/contextual-retrieval)).
3. **Elle obtient l'essentiel des gains de l'agent, pour une fraction du coût.** D'après [Ferrazzi et al. (2026)](https://www.arxiv.org/pdf/2601.07711), un RAG amélioré avec reranking sélectionne mieux les documents qu'un agent, avec un coût et un temps de réponse nettement plus faibles. Pour un corpus d'une seule loi, l'agent n'apporte pas assez pour justifier ce surcoût.
4. **Elle respecte les contraintes techniques du projet** : un seul appel au LLM par question, des modèles open source qui tournent sur CPU, et Qdrant qui s'ajoute simplement comme un conteneur Docker de plus.
5. **Elle se démontre par des chiffres.** Le pipeline étant déterministe, on peut mesurer chaque étape et **comparer A et B sur le même jeu de questions** dans MLflow (voir 7.7). C'est l'argument le plus convaincant en soutenance : montrer, chiffres à l'appui, ce que chaque amélioration apporte.
6. **Elle prépare l'évolution.** Si les questions complexes s'avèrent fréquentes, on pourra ajouter une étape de reformulation de la question, puis un agent, en réutilisant le même index Qdrant. Rien n'est perdu.

**Plan de réalisation :** construire d'abord l'approche A (référence, 3 à 4 jours), puis ajouter une à une les améliorations de B en mesurant le gain de chacune : découpage par article, recherche hybride, reranking, puis abstention.

### 7.6 Architecture détaillée de l'approche retenue

L'architecture se divise en deux chaînes : l'**indexation**, exécutée une fois à chaque mise à jour du corpus, et la **réponse**, exécutée à chaque question.

*Diagram: Chaque réponse s’appuie sur des articles retrouvés, triés puis vérifiés (architecture du RAG hybride retenu · indexation et réponse)*

Indexation (hors ligne, à chaque mise à jour du corpus)\
Réponse à une question (en ligne)\
lit l’index\
oui\
non\
Extraction · PDF vers texte\
Découpage · par article\
Contexte · + n° d’article\
Encodage · BGE-M3 + BM25\
Qdrant · index hybride\
Question · de l’utilisateur\
Recherche hybride · BM25 + dense, RRF\
Reranking · top 20 → top 5\
Score ≥ seuil ?\
Génération · LLM + passages\
Vérification · des citations\
Réponse · + articles cités\
Abstention · « je ne sais pas »

Une question n'aboutit à une réponse que si le meilleur passage dépasse le seuil de pertinence ; sinon l'assistant s'abstient. Chaque citation générée est contrôlée avant affichage.

| Étape | Outil retenu | Rôle |
| --- | --- | --- |
| Extraction | PyMuPDF | Convertir les PDF officiels en texte |
| Découpage | Script Python (expressions régulières sur « Article N ») | Un passage par article, alinéas si l'article est long |
| Encodage | BGE-M3 (dense + mots-clés) | Vecteurs multilingues, français et arabe |
| Base | Qdrant (conteneur Docker) | Recherche hybride avec fusion RRF native |
| Reranking | bge-reranker-v2-m3 | Tri fin des 20 candidats, sur CPU |
| Orchestration | LangChain | Enchaînement des étapes et gestion des requêtes au LLM |
| Génération | LLM via API (ex. Mistral AI), Ollama en repli | Réponse en français avec citations \[n\] |
| Évaluation | RAGAS + MLflow | Mesure et comparaison des versions |

### 7.7 Évaluation de la qualité du RAG

L'assistant est évalué comme le modèle de comptage : sur un jeu de test fixe, avec des métriques suivies dans MLflow, en comparant l'approche A (référence) à l'approche B (retenue).

**Jeu de test (versionné avec DVC) :** 50 questions rédigées par l'équipe, chacune avec l'article attendu et une réponse de référence :

- 30 questions simples, dont la réponse tient dans un seul article ;
- 10 questions qui combinent deux articles ;
- 10 questions hors sujet ou sans réponse dans le corpus, pour tester l'abstention.

| Étape | Métrique | Ce qu'elle mesure | Cible |
| --- | --- | --- | --- |
| Recherche | Recall@5 | L'article attendu est-il dans les 5 passages retenus ? | ≥ 0,85 |
| Recherche | MRR | L'article attendu est-il bien classé en tête ? | ≥ 0,70 |
| Réponse | Fidélité (RAGAS *faithfulness*) | La réponse est-elle entièrement appuyée par les passages ? | ≥ 0,85 |
| Réponse | Pertinence (RAGAS *response relevancy*) | La réponse répond-elle bien à la question ? | ≥ 0,80 |
| Citations | Exactitude des citations | L'article cité est-il le bon ? | ≥ 90 % |
| Abstention | Abstention correcte | L'assistant refuse-t-il les questions hors corpus ? | ≥ 90 % |
| Performance | Temps de réponse | Délai entre la question et la réponse, sur CPU | ≤ 5 s |

Les métriques de réponse sont calculées avec la bibliothèque **RAGAS**, qui mesure notamment la fidélité de la réponse aux passages et la précision ou le rappel des passages retrouvés ([description des métriques RAGAS](https://docs.nvidia.com/nemo-platform/documentation/evaluate-models/metrics/rag-metrics)). Les cibles sont des objectifs de départ, à ajuster après les premières mesures.

**Expérience d'ablation :** chaque amélioration de B est activée l'une après l'autre (découpage par article, puis recherche hybride, puis reranking, puis abstention). Le gain de chaque étape est enregistré dans MLflow et présenté dans le rapport sous forme de tableau comparatif.

### 7.8 Exigences du RAG

| Exigence | Critère |
| --- | --- |
| Sources citées | 100 % des réponses comportent au moins une source vérifiable |
| Fidélité | Mesurée avec RAGAS sur un jeu de 50 questions (voir 7.7) |
| Langue | Questions et réponses en français |
| Sécurité | Endpoint protégé par JWT ; ajout de documents réservé à l'administrateur |
| Traçabilité | Corpus versionné avec DVC ; paramètres (taille de passage, k, modèle) suivis dans MLflow |

### 7.9 Lien avec le comptage

L'interface peut relier les deux volets : après un comptage, l'utilisateur interroge l'assistant sur les règles applicables (par exemple la circulation des poids lourds) pour interpréter les résultats.

### 7.10 Assistant vocal (extension du bonus)

L'assistant vocal ajoute une entrée et une sortie orales à l'assistant, sans rien changer à la chaîne de recherche décrite en 7.6. Il correspond au cas d'utilisation UC18, qui étend UC9, et aux choix FE13 et BE13.

1. L'utilisateur maintient le bouton micro ; le navigateur enregistre 30 s au plus (MediaRecorder, format WebM/Opus).
2. Le fichier est envoyé à `POST /v1/rag/transcribe` : jeton JWT obligatoire, 2 Mo au plus, limite de débit slowapi.
3. faster-whisper transcrit en français ; le fichier audio est supprimé aussitôt et seul le texte est renvoyé.
4. Le texte s'affiche dans le champ de saisie : l'utilisateur le vérifie ou le corrige, puis l'envoie à `/v1/rag/ask` comme une question écrite.
5. Le bouton « Écouter » lit la réponse avec la synthèse vocale du navigateur. Les numéros de citation ne sont pas lus ; les sources restent affichées à l'écran.

**Exigences :** transcription en moins de 3 s pour une question de 10 s sur CPU ; taux d'erreur de mots (WER) inférieur à 15 % sur 30 questions enregistrées par l'équipe, mesuré dans MLflow ; aucun audio conservé ; HTTPS obligatoire pour l'accès au micro ; la saisie au clavier reste toujours possible.

**Priorité :** développé en dernier, une fois l'assistant texte évalué. S'il manque du temps, l'assistant texte suffit et la voix passe en perspective.

## 8. Livrables, planning et pilotage

Le projet se termine par un dépôt Git complet, une application déployée, un rapport et une soutenance ; les dates exactes sont à caler sur le calendrier du module.

### 8.1 Livrables

| N° | Livrable | Contenu |
| --- | --- | --- |
| L1 | Dépôt Git | Code source, `README.md`, structure claire, historique de commits par membre |
| L2 | API | Service FastAPI documenté (`/docs`) et sécurisé |
| L3 | Interface | Application web connectée à l'API |
| L4 | Tests | Suite pytest + collection Bruno (dossier api-tests/) + pipeline CI GitHub Actions |
| L5 | Conteneurs | Dockerfiles + `docker-compose.yml` fonctionnels |
| L6 | MLOps | Expériences MLflow, modèle enregistré, données versionnées DVC |
| L7 | Déploiement | `DEPLOYMENT.md` + URL de l'application en ligne |
| L8 | Rapport | Document PDF final |
| L9 | Soutenance | Présentation + démonstration en direct |
| L10 (bonus) | Assistant RAG | Module RAG avec sources + jeu de questions d'évaluation |

### 8.2 Planning prévisionnel (8 semaines indicatives)

1. **S1 – Cadrage** : cahier des charges, choix techniques, dépôt Git, répartition des rôles.
2. **S2 – Données et modèle** : collecte des vidéos, annotation du jeu d'évaluation, DVC, premiers tests YOLO.
3. **S3 – Comptage** : suivi ByteTrack, ligne virtuelle, comparaison des variantes dans MLflow.
4. **S4 – API** : endpoints FastAPI, authentification JWT, validation, tests unitaires et API.
5. **S5 – Interface et Docker** : interface React + Tailwind, Dockerfiles, docker compose, CI.
6. **S6 – Bonus RAG** : corpus, indexation, endpoint `/rag/ask`, évaluation RAGAS sur 50 questions et comparaison A/B (l'approche A de référence est préparée dès S4 par le développeur front/RAG) ; puis assistant vocal (FE13, BE13, 2 à 3 jours) une fois l'assistant texte validé.
7. **S7 – Déploiement** : mise en ligne, tests de fumée, `DEPLOYMENT.md`, corrections ; puis, si les exigences obligatoires sont terminées, bonus caméras 511NY (F12) avec une vidéo de secours prête pour la soutenance ; en dernier, si le temps le permet, vitesse estimée (BE14).
8. **S8 – Finalisation** : rapport, préparation de la soutenance, répétition de la démo.

### 8.3 Organisation de l'équipe

Le projet est découpé en quatre parts de charge comparable. Chaque membre possède un bloc complet (code, tests, documentation, chapitre du rapport, partie de la démo) : le jury peut ainsi interroger chacun sur une partie qu’il maîtrise de bout en bout. Les noms sont à compléter par l’équipe.

| Membre | Rôle | Fonctionnalités | Cas d’utilisation | Écrans de la maquette | Livrables |
| --- | --- | --- | --- | --- | --- |
| **Membre 1** — à compléter | Ingénieur ML (modèle et MLOps) | BE2, BE3, BE4, BE10, BE12, BE14 (extension) | UC13, UC14, UC15 | Aucun en propre ; fournit les chiffres de Supervision (registre MLflow) | L6, chapitre « Modèle » du rapport |
| **Membre 2** — à compléter | Développeur back-end, Docker et déploiement | BE1, BE5, BE6, BE7, BE8, BE9 | UC1, UC2, UC5, UC7, UC8, UC10, UC12, UC16 | Contrats d’API de tous les écrans | L2, L4 (pytest, Bruno, CI), L5, L7 |
| **Membre 3** — à compléter | Développeur front-end et chef de projet (intégration) | FE1 à FE12, FE14, partie interface de FE13 | Toutes les interfaces : UC1 à UC12, UC17, UC18 | Les 15 écrans (Jour, Nuit, mobile) | L1, L3, coordination de L8 et L9 |
| **Membre 4** — à compléter | Assistant RAG et services externes | BE11, BE13, service 511NY (CameraFeedService) | UC9, UC11, UC17, UC18 | Données des écrans Assistant, Corpus RAG et Caméras 511NY | L10 (bonus), chapitre « Assistant » du rapport |

#### Membre 1 — Ingénieur ML (modèle et MLOps)

**Mission :** produire un comptage fiable et mesuré, et le rendre reproductible.

- Collecter les données (UA-DETRAC, vidéos de l’équipe), annoter le jeu d’évaluation (vérité terrain des comptages) et tout versionner avec DVC.
- Comparer YOLO26n, YOLO11n et YOLOv8n (BE2) dans MLflow : mAP50, erreur de comptage, changements d’identifiant (ID switches), images par seconde sur CPU.
- Régler le suivi ByteTrack (BE3) et la logique de franchissement de ligne par classe et par sens (BE4).
- Livrer à Membre 2 une fonction Python simple, `count_video(chemin, ligne, seuil, classes)`, qui renvoie les comptes, la vidéo annotée et les étapes d’avancement.
- Exporter le modèle retenu en OpenVINO (BE12), le promouvoir au statut « Production » dans le registre MLflow (BE10, UC15).
- Extension, si le temps le permet : vitesse estimée par calibration sur 4 points (BE14).
- **Tests :** tests unitaires de la logique de comptage sur des trajectoires simulées.
- **Jalons :** S2 premiers tests YOLO et DVC ; S3 comptage + comparaison MLflow ; S4 fonction livrée à Membre 2 ; S7 vitesse (option).

#### Membre 2 — Développeur back-end, Docker et déploiement

**Mission :** exposer le modèle par une API documentée et sécurisée, puis tout conteneuriser et déployer.

- API FastAPI (BE1) avec la documentation `/docs` : `/auth/token`, `/auth/refresh`, `/health`, `/v1/detect/image`, `/v1/count/video`, `/v1/jobs/{job_id}`, `/v1/jobs/{job_id}/annotated`, `/v1/history`.
- Endpoints d’administration à ajouter pour les écrans admin : comptes (création, désactivation, rôles) et supervision (état des services, jobs par heure, journaux).
- Sécurité : JWT + bcrypt, jeton de rafraîchissement en cookie HttpOnly, contrôle du rôle admin (403), limite de débit slowapi (BE5, BE9).
- Traitement des vidéos en tâche de fond avec suivi d’avancement (BE6), base SQLite + SQLAlchemy (BE7), stockage et purge automatique après 24 h (BE8, UC16).
- Dockerfiles, `docker-compose.yml` (API, front, MLflow, Qdrant, Nginx), pipeline GitHub Actions, mise en ligne et `DEPLOYMENT.md`.
- **Tests :** pytest sur tous les endpoints et la sécurité ; collection Bruno (dossier api-tests/) exécutée dans la CI.
- **Jalons :** S1 contrat d’API (schémas OpenAPI) partagé avec Membres 3 et 4 ; S4 API complète avec la fonction de Membre 1 ; S5 Docker et CI ; S7 déploiement.

#### Membre 3 — Développeur front-end et chef de projet

**Mission :** construire l’application web fidèle à la maquette, et coordonner l’équipe.

- Mettre en place React + TypeScript + Vite + Tailwind + shadcn/ui (FE1, FE2) avec les jetons du système visuel : police Overpass, couleurs, couleurs par classe, thèmes Jour et Nuit.
- Construire les 15 écrans de la maquette : connexion, nouvelle analyse en 3 étapes, caméras, comptage en cours, résultats vidéo et image, historique, assistant, 403, comptes, corpus, supervision, version mobile.
- Navigation et protection des pages admin (FE3), appels API et cache (FE4), connexion (FE5), dépôt et ligne de comptage (FE6), lecteur vidéo (FE7), graphiques (FE8), suivi du job (FE9), historique (FE10), interface de l’assistant (FE11), formulaires (FE12), micro et lecture vocale côté interface (FE13), animations (FE14).
- Tant que l’API n’est pas prête, travailler avec des réponses simulées tirées du contrat d’API de Membre 2.
- **Chef de projet :** tableau de suivi GitHub Projects, réunion hebdomadaire, revue des pull requests, assemblage du rapport et de la soutenance.
- **Tests :** Vitest + React Testing Library sur les composants clés (connexion, ligne de comptage, résultats).
- **Jalons :** S2 squelette et jetons de design ; S4 écrans d’analyse sur données simulées ; S5 branchement sur l’API réelle ; S6 écrans assistant et admin ; S8 rapport et soutenance.

#### Membre 4 — Assistant RAG et services externes

**Mission :** réussir le bonus (assistant avec sources) et brancher les services extérieurs.

- Corpus : loi 52-05 (modifiée par la loi 116-14) et décret 2-10-420, extraction PyMuPDF, découpage par article avec en-tête de contexte.
- Chaîne RAG retenue (BE11, approche B) : BGE-M3 dense et creux + BM25, recherche hybride Qdrant avec fusion RRF, reranker bge-reranker-v2-m3, seuil d’abstention, réponse avec citations \[n\] vérifiées, LLM par API avec repli Ollama.
- Endpoints `/v1/rag/ask`, `/v1/rag/documents` et réindexation pour l’écran Corpus (UC11), en suivant les conventions de Membre 2.
- Évaluation RAGAS sur 50 questions et comparaison avec l’approche A de référence, suivie dans MLflow.
- Service 511NY (CameraFeedService) : liste des caméras en cache 1 h, capture d’un extrait, clé dans la variable `NY511_API_KEY` uniquement, vidéo de secours pour la soutenance (UC17).
- Assistant vocal après validation de l’assistant texte : transcription faster-whisper, `/v1/rag/transcribe` (BE13, UC18).
- **Tests :** tests pytest des endpoints RAG et 511NY, jeu de questions d’évaluation versionné avec DVC.
- **Jalons :** S4 approche A de référence ; S6 approche B + évaluation ; S7 511NY et voix.

#### Points de rendez-vous entre membres

| Quand | Qui | Ce qui est livré |
| --- | --- | --- |
| Fin S1 | Membre 2 → Membres 3 et 4 | Contrat d’API : routes, schémas de requête et de réponse, codes d’erreur |
| Fin S3 | Membre 1 → Membre 2 | Fonction `count_video` testée, modèle exporté et enregistré dans MLflow |
| Fin S5 | Membre 2 → Membres 3 et 4 | API complète dans Docker Compose, utilisable par tous |
| Fin S6 | Membre 4 → Membre 3 | Endpoints RAG stables pour l’écran Assistant et l’écran Corpus |
| S8 | Tous → Membre 3 | Chapitre du rapport de chacun et sa partie de la démo |

**Règles communes :** une branche par fonctionnalité et une pull request relue par un autre membre ; aucune clé ni mot de passe dans Git ; chacun présente sa partie à la soutenance.

Outils de collaboration : GitHub (issues, pull requests, branches par fonctionnalité), un tableau de suivi (GitHub Projects ou Trello), réunion d'avancement hebdomadaire.

### 8.4 Risques et parades

| Risque | Impact | Parade |
| --- | --- | --- |
| Inférence trop lente sans GPU | Démo lente, timeouts | Modèle *n*, réduction de résolution, échantillonnage d'images, traitement asynchrone, Google Colab pour les expériences |
| Double comptage ou oubli (occlusions) | Erreur de comptage élevée | Tracking ByteTrack, réglage du seuil, position de la ligne, mesure de l'erreur sur vérité terrain |
| Classes COCO mal adaptées (tuk-tuk, utilitaires) | Mauvaise classification | Fine-tuning léger sur quelques centaines d'images annotées |
| Hallucinations du RAG | Réponses fausses | Réponse limitée au contexte, citations obligatoires, réponse « je ne sais pas » |
| Retard sur le planning | Livrables incomplets | Prioriser les exigences obligatoires, RAG traité après le socle |
| Hébergement gratuit limité (RAM, mise en veille) | Déploiement instable | Images légères, test du déploiement dès S5, solution de repli locale |
| Apprentissage de React et TypeScript | Retard sur l'interface | Démarrer dès S2 avec un squelette Vite + shadcn/ui, valider les maquettes tôt, garder toute la logique métier dans l'API |
| API 511NY ou caméra indisponible le jour de la soutenance | Démonstration en direct impossible | Vidéo de secours préenregistrée, message d'erreur clair, cache de la liste des caméras, F12 développée seulement après les exigences obligatoires |
| Transcription vocale erronée (accent, mélange darija et français, termes juridiques) | Question mal comprise, réponse hors sujet | Transcription affichée et modifiable avant envoi, Whisper forcé en français, saisie au clavier toujours disponible, voix développée en dernier |
| Vitesse estimée prise pour une mesure exacte | Conclusions fausses sur les excès de vitesse | Toujours affichée avec « ≈ » et le mot « estimée », marge d'erreur mesurée et publiée, vitesse relative sans unité tant que la route n'est pas calibrée |
