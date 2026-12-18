# Carnet d'entraînement

Notes de fonctionnement et de mise à jour, par version (v40 : plusieurs entraîneurs ; puis v41 à v46 en fin de fichier).

## v40 — plusieurs entraîneurs

Une seule appli et un seul Google Sheet, avec une clé par entraîneur. L'admin (G.) garde tout ; une entraîneuse (Cylia, rôle `coach`) a la même appli sans Tests ni import Lenex, avec ses nageurs, ses notes et ses favoris.

## Fonctionnement

**Script (`backend/Code.gs`, clés factices dans le dépôt)**
- `COACHES` remplace `KEY` : `{ '<clé>': { id, role } }`. Ping, pull, post et relais World Aquatics acceptent toutes les clés de la liste. `a=ping` renvoie aussi `{ coach, role }`.
- `notes` et `follow` sont privés : à l'écriture, l'id devient `<id entraîneur>__<id>`. Au pull, chacun ne reçoit que les siens, préfixe retiré. L'appli ne voit jamais d'id préfixé. Une ligne pas encore migrée (sans préfixe) n'est envoyée qu'à l'admin.
- Rôle `coach` : les documents `tests` ne lui sont jamais envoyés. Ses écritures `tests` sont **ignorées sans erreur** (`refused` dans la réponse) : avec une erreur, l'appli garderait tout le lot en file et renverrait indéfiniment ses autres écritures.
- `migrerV40()` (lance `migrate_()`, à exécuter depuis l'éditeur ; une fonction dont le nom finit par `_` n'apparaît pas dans la liste de l'éditeur) :
  - renomme `notes/*` et `follow/*` en `gj__…`, avec `maj` à maintenant. Si la ligne `gj__…` existe déjà (écrite entre le déploiement du script et la migration), la plus récente est gardée et l'autre retirée ;
  - crée `follow/gj__mine` s'il manque : `groupes` = Regio Élite + Regio Espoir ; `plus` = nageurs `mine` ≠ false hors de ces groupes ; `moins` = nageurs de ces groupes marqués `mine:false`. Résultat : exactement la liste v39 ;
  - relancée, elle ne change rien. Elle renvoie un résumé (`renamed`, `merged`, `mine`), visible dans le journal d'exécution.

**Mes nageurs**
- Document privé `follow/mine` : `{ groupes, plus, moins }`. Une seule règle, `CU.myKeys` (common.js) : groupe (`grpOf`) dans `groupes`, plus `plus`, moins `moins`. `rosterList` (carnet.js), `rosterKeys` (app.js) et `roster` (suivi.js) passent tous par `myKeys()`. Le champ `athletes.mine` n'est plus lu ni écrit (l'import Lenex ne l'écrit plus).
- Sans `follow/mine` : sur l'appareil admin, comportement v39 (`mine !== false`) ; chez un entraîneur, aucun nageur, et le choix des groupes s'ouvre dès la première synchronisation terminée.
- Onglet Nageur : un intertitre par groupe choisi (ordre de `groupes`), puis « Autres ». Bouton **Mes nageurs** dans la barre des filtres : cases des groupes présents dans `athletes` avec leur effectif, recherche par nom pour ajouter ou retirer. Chaque changement s'enregistre aussitôt.
- Compétition et Suivi : uniquement mes nageurs (recherche automatique des compétitions, enregistrement et archivage du direct, relais, Mon club, couleur, fiche du carnet).

**Feuilles de route communes (`meets`)**
- À l'affichage, chacun ne voit que ses nageurs. Un nageur absent du carnet (Lenex du club) reste affiché comme en v39 ; celui d'un autre entraîneur non. Un relais est affiché si l'un des relayeurs est à moi, ou si aucun n'est à un autre entraîneur.
- Mise à jour automatique depuis le direct : les engagements des nageurs de l'autre entraîneur, avec leurs épreuves et réunions, sont **gardés**. En v39, chaque appareil réécrivait la feuille avec ses seuls nageurs : les deux appareils se seraient effacés l'un l'autre.
- Bouton « Retirer la feuille de route » supprimé pour tout le monde (la feuille est commune ; elle quitte l'onglet seule le mercredi qui suit la compétition).
- **Changements visibles pour l'admin** : plus de bouton « Retirer la feuille de route » ; une feuille importée d'un Lenex du club n'affiche plus les nageurs Futura et Kids 10 (ils ont maintenant une fiche et sont à Cylia).

**Profil**
- Au démarrage en ligne, l'appli fait un `ping` et garde `{ coach, role }` (`cs-cfg`). Sans réponse ou avec l'ancien script, l'appareil reste admin.
- Entraîneur : onglet Tests et import Lenex masqués ; un état enregistré qui pointe sur Tests ouvre Nageur. En-tête : « Lausanne Aquatique · » suivi des groupes choisis (pour l'admin, le texte est le même qu'avant).
- Changement d'entraîneur sur un même appareil : les notes, favoris et tests locaux de l'entraîneur précédent, et ses écritures en attente sur ces collections, sont retirés de l'appareil (ils restent dans le Sheet) ; sur un appareil v39, le premier ping avec la clé admin ne retire rien.

**Meilleurs temps importés** : fiche nageur et MPP de la feuille de route affichent « Team Manager » et le nom de la compétition pour un `pb` dont `source === "engagements"` ; « swimrankings » sinon.

## Données

- Aucune donnée réécrite dans `athletes`, `swims`, `pb`, `meets`, `meetx`, `tests`.
- `notes/*`, `follow/*` → `gj__*` (migration). Nouveau : `follow/gj__mine`, puis `follow/cylia__mine` au premier choix de Cylia.
- `athletes.mine` reste dans les fiches mais n'est plus utilisé.

## Tests

`node --test tests/*.test.js` : 62 tests, tous verts.
- `tests/backend.test.js` : le vrai `backend/Code.gs` exécuté dans Node avec une feuille simulée (`tests/fake-gas.js`) : clés, ping, séparation des notes et des favoris, `tests` refusés sans bloquer le lot, migration (deux fois, doublon préfixé), appli v39 avant et après migration.
- `tests/mes-nageurs.test.js` : `myKeys` (groupes, plus, moins, Elite / Espoir, `follow/mine` absent), `rosterList` dans les deux profils, feuille de route commune, source Team Manager, plus aucun test sur `mine`.
- `tests/v40.e2e.test.js` (Chromium + faux Apps Script, 74 nageurs, 71 meilleurs temps) :
  - appli v39 (commit a275a07) contre le nouveau script, avant puis après `migrate_()` lancée deux fois : écran identique ;
  - appareil admin avec données v39 et une écriture en attente, passé en v40 : aucune note, aucun favori, aucun nageur ni test perdu ; écriture en attente bien envoyée ; Nageur, Tests, Suivi et trois fiches identiques à v39, 28 nageurs ; Compétition identique sauf les deux nageurs Futura et le bouton « Retirer la feuille de route » retirés ;
  - Cylia : choix des groupes au premier démarrage, ni Tests ni import, 46 nageurs en deux groupes, ni mes notes ni mes favoris, sa note n'arrive pas chez moi, Tests inaccessible via `ct-view`,  écriture `tests` ignorée et file vidée ;
  - compétition créée depuis le direct sur les deux appareils : aucun engagé ne disparaît.
- `SHOTS=<dossier>` enregistre des captures aux étapes clés.

## Non vérifié

- Le vrai Apps Script : testé contre une copie exécutée dans Node (même code, `SpreadsheetApp` simulé). Les quotas, le temps d'exécution de `migrate_()` sur le vrai Sheet et le comportement exact de `deleteRow` ne sont pas vérifiés.
- Le vrai direct swimrankings et World Aquatics : simulés ou coupés pendant les tests.
- Le téléphone : testé en 1280 px seulement. Le bouton « Mes nageurs » est dans la barre des filtres, visible sur mobile, mais je ne l'ai pas regardé à cette taille.

## v41 (après contrôle sur les vraies données)

- Onglet Compétition : une feuille de route commune où l'on n'a aucun nageur engagé n'apparaît plus (Cylia voyait « Championnats vaudois 2026 » avec 0 nageur). `shownMeets()` dans carnet.js ; testé dans `tests/v40.e2e.test.js`.
- Contrôle en ligne avant l'envoi du lien de Cylia : site en v40, script déployé (clé inconnue refusée, ping de Cylia = coach), migration faite (`gj__…`, `follow/gj__mine` = Regio Élite + Regio Espoir), Sheet privé ; l'appli en ligne ouverte avec son lien (écritures bloquées) : 74 nageurs, ni notes, ni favoris, ni tests, aucune erreur.
- **Réglages des notes** (onglet Compétition, bouton « Réglages des notes ») : chaque entraîneur choisit ce que ses cartes de course proposent : chaque étiquette (Départ, Coulées, Virages, Nage, Finish, Allure, Technique, Début, 1re / 2e moitié, Fin, nages du 4 nages), respirations, passages vidéo, commentaire, et l'affichage des temps de passage (direct, résultat, MPP). Document privé `follow/prefs { hide:[…] }`, sur tous ses appareils ; sans document, tout est affiché comme avant. Une note déjà prise n'est jamais effacée par un réglage : un commentaire masqué reste dans le Sheet et réapparaît si on le réaffiche.
- Cylia : `follow/cylia__prefs` déjà enregistré dans le Sheet : seules Départ, Coulées, Virages et Nage restent. Elle peut le changer elle-même.
- Test : `tests/v40.e2e.test.js`, « réglages des notes » (cartes de Cylia réduites à ces quatre étiquettes, commentaire déjà écrit conservé, cartes de l'admin inchangées). 63 tests, tous verts.

## v42

- Lien de connexion (`#cfg=`) ouvert sur un appareil déjà connecté avec une autre clé : l'appli demande avant de changer de compte (« Cet appareil est déjà connecté (compte « gj »)… Remplacer la connexion ? »). Avant, le lien de Cylia ouvert sur l'appareil de l'admin le basculait sans prévenir sur le compte de Cylia : plus d'onglet Tests, Compétition vide, notes masquées. Test : `tests/v40.e2e.test.js`. 64 tests, tous verts.

## v43

- **Démarrage surveillé** : si l'appli n'a pas ouvert sa base au bout de 12 s, « Chargement de la compétition… » est remplacé par « Le démarrage n'a pas abouti », la cause (erreur de script, base de l'appareil sans réponse, délai dépassé) et deux boutons : **Recharger** et **Réparer l'appli**. Réparer vide le cache de l'appli (service worker et fichiers), puis recharge. Il ne touche ni aux données de l'appareil ni à la connexion.
- Base de l'appareil (IndexedDB) : l'ouverture est réessayée une fois si elle ne répond pas en 4 s. Safari sur iPhone la laisse parfois sans réponse.
- Une erreur dans le panneau de synchronisation n'empêche plus l'appli de démarrer.
- En-tête : « Carnet d'entraînement », « Lausanne Aquatique » en petit à côté (en dessous sur téléphone), puis les groupes et la version sur la ligne suivante. Même nom dans le titre de l'onglet et pour l'appli installée.
- Test : `tests/boot.e2e.test.js` (cas normal, base sans réponse, fichier en erreur). 68 tests, tous verts.

## v44 (corrections après audit)

- **Saisies de compétition communes** (`meetx` : forfaits, finales, temps saisis) : seules les cases changées partent (`update`, `null` = case retirée). Avant, chaque appareil réécrivait tout le document et effaçait les saisies de l'autre entraîneur faites depuis sa dernière relecture (45 s). `Store` accepte maintenant un `update` sur un document absent de l'appareil (le script fusionnait déjà ainsi).
- **Changement de compte** (`Store.configure`) : ni envoi ni relecture pendant le changement. Les écritures en attente de l'ancien compte partent d'abord avec l'ancienne clé ; avant, une synchro lancée pendant le `ping` pouvait les ranger chez l'autre entraîneur, et une relecture en cours remettait ses notes sur l'appareil.
- **Direct de l'onglet Compétition** : délai maximal de 20 s par requête et `L.busy` remis à faux dans un `finally`. Une requête sans réponse figeait le direct jusqu'au redémarrage.
- **Relecture** : reprend 6 min en arrière au lieu de 15 s. Les lignes d'un gros lot (import Lenex, restauration), visibles seulement à la fin de l'exécution du script, ne sont plus sautées.
- **Feuille de route depuis le direct** : relecture du Sheet juste avant de garder les engagés de l'autre entraîneur.
- **JSZip** servi par l'appli (`jszip.min.js`, paquet npm officiel 3.10.1) au lieu du CDN : plus de code tiers qui pourrait lire la clé, et l'import Lenex marche hors ligne.
- **Script** : une ligne au JSON abîmé est sautée au lieu de bloquer la relecture de tous les appareils. **À recoller dans Apps Script et redéployer (nouvelle version).**
- Outils communs regroupés dans `common.js` (`isoDay`, `tmo`, `pool`, `heatTxt`) ; `esc` et `fmt` de carnet.js sont `CU.h` et `CU.tf`.
- Tests : `tests/v40.e2e.test.js` (saisies `meetx` simultanées, changement de compte avec une note en attente ; les deux échouaient avant), `tests/backend.test.js` (ligne abîmée, fusion `meetx`). 68 tests, tous verts.

## v45

- **Synchro chez un entraîneur (Cylia)** : plus de bouton ni de panneau, seulement une pastille dans l'en-tête : verte = synchronisé, grise = envoi en cours ou en attente, orange-rouge = hors ligne. Le texte est dans l'info-bulle et pour les lecteurs d'écran. L'admin garde son bouton et son panneau (sauvegarde, lien de connexion).
- **Compétition** : plus de choix manuel (« + Compétition », « Créer depuis les résultats en direct »). Les compétitions où mes nageurs sont engagés sont créées toutes seules, avec toutes leurs épreuves individuelles : recherche à l'ouverture de l'appli (au plus une fois par heure, au lieu d'une fois par jour) et dès que « Mes nageurs » change. Limite : pays déjà nagés dans les 2 dernières années (et la Suisse), 3 semaines à l'avance. L'admin peut toujours importer un Lenex d'engagements.
- **Cartes de course** : le mot « Passages vidéo » est retiré ; les cases 15 / 35 / 65 / 85 m restent (masquables dans « Réglages des notes »).
- Test : `tests/v40.e2e.test.js`, pastille de Cylia sans panneau, plus de choix manuel ni du mot chez personne. 69 tests, tous verts.

## v46

- Nouvelle icône (nageur, carnet, chronomètre) : `icon-192.png` et `icon-512.png`, fond bleu nuit jusqu'aux bords et dessin dans la zone sûre des icônes « maskable » (le téléphone découpe lui-même la forme arrondie ou ronde).

## v47

- Carte « En ce moment » (Compétition, pendant le direct) : un clic, ou Entrée, sur une ligne sous « Prochaine série » passe en « Par jour », ouvre le jour de la course et fait défiler jusqu'à la carte du nageur (jusqu'à l'épreuve pour un relais). La course est retrouvée par son numéro d'épreuve. Les cartes de course portent maintenant `data-a` (clé du nageur). Test : `tests/v40.e2e.test.js`, « Prochaine série ». 74 tests, tous verts.

## v48

- **Direct figé pendant une série de résultats** (p. ex. 50 dos avec beaucoup de nageurs engagés) : à chaque nouveau temps, l'enregistrement automatique réécrivait le document de **tous** mes nageurs, un par un, et chaque écriture redessinait tout l'écran (30 nageurs = 30 redessins par actualisation). Rien n'empêchait deux enregistrements en même temps : quand l'un durait plus de 30 s, l'actualisation suivante en lançait un autre, ils s'empilaient et l'appli ne répondait plus.
  - Seuls les nageurs dont les résultats ont changé sont réécrits (`CU.swimsToWrite`), toutes les écritures partent ensemble.
  - `Store` annonce une écriture tout de suite : une rafale d'écritures ne redessine l'écran qu'une fois.
  - Un seul enregistrement automatique à la fois ; une demande pendant un enregistrement est faite une fois à la fin, avec les derniers résultats.
- Tests : `tests/common.test.js` (`swimsToWrite`), `tests/v40.e2e.test.js` (30 écritures → 1 redessin, aucune perdue ; échouait avant : 30 redessins). 76 tests, tous verts.

## v49

- **Étoile flottante** (onglet Compétition, en bas à gauche) : ouvre le Suivi directement sur « Favoris ».
- **Nom d'un nageur** (vue Par jour, cartes de course et relayeurs) : ouvre la vue Par nageur sur ce nageur.
- **Temps de réaction** : celui de chaque relayeur dans les relais du direct (« réac. 0.32 » à côté de son temps ; 1er relayeur = départ). En course individuelle, il était déjà affiché depuis le direct ; il l'est aussi pour un résultat enregistré dans le carnet. swimrankings ne le donne que si la piscine le mesure.
- **Catégorie à côté du nom** : celle de l'épreuve dans le direct (swimrankings ne donne que des âges : « 15 ans », « 16 ans et + »), déduite de l'âge du nageur avant la course ; sinon son année de naissance (relayeurs : année de naissance). La case « Place » indique aussi la catégorie.
- Test : `tests/v40.e2e.test.js`, direct simulé (catégorie, réaction en course et en relais, nom → Par nageur, étoile → favoris). 77 tests, tous verts.

## v50

- Étoile flottante (Compétition, en bas à gauche) : étoile dorée dessinée (SVG), sans rond derrière, avec une ombre légère pour rester visible sur les cartes. Même rendu sur tous les téléphones (le caractère « ★ » dépendait de la police).

## v51

- Suivi : les médailles s'affichaient toutes « Bronze ». swimrankings code la médaille en chiffre (« 1 », « 2 », « 3 », absente sans médaille), le code attendait les lettres de World Aquatics (G/S/B). `CU.medalPill` (common.js) lit les deux ; test dans `tests/common.test.js`.

## v52

- **Suivi : catégorie à côté du nom**, comme dans Compétition (« 15 ans », « 16 ans et + », d'après la catégorie de la course ou l'âge du nageur) ; sinon année de naissance (World Aquatics : année de naissance). La fonction est partagée (`CU.agLabel`, `CU.agCat` dans common.js).
- Suivi, classement d'une épreuve à plusieurs catégories : le titre de chaque catégorie s'affiche (il cherchait un champ « name » que swimrankings ne donne pas).
- Suivi « Tous » : les pauses et cérémonies du programme swimrankings (round 11, sans distance) ne s'affichent plus comme une épreuve « NaN », et ne sont plus demandées à chaque rafraîchissement.
- Tour des données : champs lus comparés aux fichiers réels (swimrankings, compétition 10950 ; World Aquatics, Mondiaux 25 m 2026). Statuts (1 HC, 2 DSQ, 3 forfait non déclaré, 6 forfait déclaré), réaction (« +0,19 »), passages, PB/SB, bassin : conformes. Seuls écarts : médaille (v51), nom de catégorie et pauses (ci-dessus).
- Test : `tests/v40.e2e.test.js`, Suivi « Mon club » simulé (Or/Argent/rien au 4e, catégorie, « Tous » sans pause).

## v53

- **Suivi, Classement d'une épreuve : une seule liste au temps**, toutes catégories confondues (rang 1, 2, 3… au temps ; ex æquo = même rang ; écart avec le plus rapide). Chaque ligne indique sa catégorie et sa médaille (attribuée dans la catégorie : deux « Or » possibles). Disqualifiés, forfaits et nageurs en course en fin de liste. Relais : aussi triés au temps.
- Lignes des nageurs (Mon club, Favoris…) inchangées : catégorie, médaille et place dans la catégorie.
- Limite : un nageur classé dans deux catégories (open + âge) n'apparaît qu'une fois, avec sa catégorie d'âge.
- Test : `tests/v40.e2e.test.js`, classement à deux catégories simulé.

## v54

- **Suivi (Mon club, Favoris, Clubs)** : sans « Classement », les nageurs suivis sont **triés au temps nagé** (toutes catégories), avec catégorie et médaille dans le titre ; puis disqualifiés / forfaits, puis ceux qui n'ont pas encore nagé.
- **Bouton « Classement »** : comme pour les relais, il **remplace** la liste par le classement complet (nageurs des autres clubs compris), sans liste en dessous. Classement **catégorie par catégorie** (ordre swimrankings), place et écart dans la catégorie, catégorie et médaille sur chaque ligne. Relais : même ordre par catégorie. « Tous » utilise le même classement.
- Test : `tests/v40.e2e.test.js` (ordre au temps, Classement qui remplace la liste, ordre par catégorie).

## v55

- Suivi, Classement : chaque catégorie commence par une **bannière qui la nomme** (« 15 ans », « 16 ans et + »), en courses individuelles comme en relais. La catégorie n'est plus répétée sur chaque ligne du classement.

## v56 — France (liveffn)

- **Suivi : pays « France (liveffn) »**, les compétitions de la Fédération française (liveffn.com) : en cours, à venir et récemment terminées. Même affichage que la Suisse : Mon club, Favoris, Clubs, Tous, classement par catégorie (finales par âge : « 14 ans »…), passages, qualification, médaille des finales A par âge.
- `ffn.js` lit les pages HTML de liveffn (pas d'API publique) et les met au format des fichiers swimrankings : le Suivi n'a pas changé. Tests : `tests/ffn.test.js` (extraits du vrai balisage, noms inventés), `tests/v40.e2e.test.js` (Suivi France de bout en bout), `tests/backend.test.js` (relais).
- **À faire une fois : recoller `backend/Code.gs` dans l'Apps Script et redéployer** (nouveau relais `?a=ffn` ; liveffn refuse la lecture directe depuis le navigateur). Lancer une fois `autoriserWA` pour autoriser liveffn.com.
- Limites : relais, listes de départ (série, ligne) et course en direct non lus ; avant la publication des résultats, un engagement est rattaché à la première course de ce nom au programme (si l'épreuve est courue par catégories, peut-être pas la bonne). Si liveffn change ses pages, la lecture casse : mettre à jour `ffn.js`. liveffn indique « reproduction interdite sans autorisation » : l'appli lit pour l'entraîneur, ne republie rien.

## v57 — Suivi France réparé

- Choisir un club dans une compétition française (p. ex. Marseille) n'affichait rien puis l'appli ne répondait plus : la recherche « où sont mes nageurs » lisait **toutes** les compétitions liveffn de la semaine (~120, ~700 pages via le relais Apps Script), qui saturait le relais. Les compétitions françaises ne sont plus parcourues par cette recherche (la Suisse, oui).
- `ffn.js` : une page demandée par plusieurs fiches à la fois n'est lue qu'une fois (un club de 11 nageurs : ~40 lectures au lieu de ~45, sans doublons simultanés).
- Tests : `tests/ffn.test.js` (une lecture par page), `tests/v40.e2e.test.js` (une autre compétition française n'est pas lue).

## v58 — onglet Tests

- **Dernier test vs précédent (4 × 400, 600, 25 m)** : chaque nageur est comparé à lui-même, son dernier test contre son précédent. Avant, seule la séance la plus récente comptait, tous groupes confondus : un rattrapage à 2 nageurs cachait les 10 autres, et si l'autre groupe avait testé plus tard, le filtre de groupe affichait « Aucun nageur… ». Sont affichés les nageurs testés dans les 3 semaines avant la séance la plus récente du groupe ; « test du … » sous le nom si ce n'est pas cette séance (25 m : et le bassin s'il diffère).
- **Téléphone (≤ 640 px)** : tableaux de saisie et de résultats affichés en fiches, une par nageur, titre de colonne au-dessus de chaque valeur ; plus rien à faire défiler de côté. Cases de saisie en 16 px (Safari ne zoome plus). Graphique du profil plus étroit, textes lisibles.
- **Saisie** : sélecteur « 400 : Tous, n° 1…4 » et « Nage : Toutes, Pap… » ; sur téléphone, un 400 (ou une nage) à la fois par défaut. Sur ordinateur, la colonne Nageur reste figée quand la grille défile. En « Tous », le groupe qui fait d'habitude le test vient d'abord (4 × 400 : Espoir ; 600 et 25 m : Élite).
- Petits points : date par défaut de « Nouvelle séance » au jour local (était en UTC : la veille entre minuit et 1 h) ; recréer une séance existante le dit au lieu d'ignorer bassin et note sans prévenir ; FC suivie de « bpm » dans l'Historique.
- Tests : `tests/onglet-tests.test.js` (lecture des temps, paliers, statuts, rattrapage, autre groupe testé plus tard, 25 m, ordre des groupes, profil ; 4 échouaient avant) ; `tests/v40.e2e.test.js` : Tests à 390 px sans défilement de côté, en saisie et dans les quatre résultats. 95 tests, tous verts.
- Non vérifié : un vrai téléphone (Chromium à 390 px seulement) ; sur des nageurs aux valeurs proches, les prénoms du graphique du profil peuvent se chevaucher.

## v62 — Sans réseau au bord du bassin

- Déjà vrai avant : hors ligne complet, l'appli s'ouvre depuis la copie de l'appareil, onglet Nageur compris (meilleurs temps, fiches).
- **Réseau faible** : le service worker n'attend plus le réseau plus de 2,5 s par fichier ; passé ce délai, il sert la copie en cache et finit le téléchargement en arrière-plan. Avant, avec un réseau qui répond au bout de 20 s, l'appli ne s'ouvrait pas.
- **Police Barlow** chargée sans bloquer le démarrage (avant, une police Google lente retenait toute l'appli).
- **Copie locale protégée** (`navigator.storage.persist()`) : le navigateur ne la vide pas quand l'appareil manque de place.
- Test : `tests/hors-ligne.e2e.test.js` (hors ligne, réseau à 15 s par fichier, police bloquée 30 s) ; il échoue sur la v61.

## v61 — 4 × 400 : tableaux alignés, comparaison en 4 colonnes

- **Séance** : titres sous le nom (Différence, Allure /100, 100 rapide, 100 lent, FC), valeurs seules dans chaque 400, une ligne par mesure à la même hauteur : plus de décalage du 400 n° 1. Lignes 100 rapide / lent et FC seulement si la séance en a. Colonne « Allure moy. /100 » (moyenne des quatre 400) retirée.
- **Dernier test vs précédent** : quatre colonnes (nageur, date et statut · 400 n° 1 · 1→4 et paliers · 400 n° 4), dernier test en gras noir, précédent en gris clair dessous. « À revoir » devient « À améliorer » (4 × 400 et 600) ; un nageur sans statut passe en fin de liste.
- Téléphone : marges des cellules réduites (3 px) pour que cinq colonnes tiennent à 390 px.

## v60 — 4 × 400 aux 100 m, écritures groupées dans le Sheet

- **4 × 400, résultats** : sous chaque 400, l'allure moyenne /100 est affichée aussi sur téléphone ; en dessous, le 100 le plus rapide et le plus lent (« 100 rapide », « 100 lent ») dès qu'au moins deux 100 ont été chronométrés. Le ▼/▲ de progression passe juste sous le temps, aligné d'un 400 à l'autre.
- **4 × 400, saisie** : passages 100 et 300 en plus du 200 (nouveaux champs `a1..a4`, `b1..b4` ; `p`, `r`, `h` inchangés). Un tableau par 400 (sur ordinateur, « Tous » faisait sinon 2400 px de large) ; sur téléphone, deux : passages 100 à 300, puis temps 400 et FC. Passages contrôlés : 100 entre 0:40 et 2:30, 300 entre 2:00 et 7:30, et toujours croissants jusqu'au 400.
- **Onglet Tests** : nageurs nommés « Prénom N. » (« Raphael D. ») ; nom complet seulement si deux nageurs ont le même prénom et la même initiale. Le nom complet reste dans l'onglet Nageur. Légendes raccourcies à une ligne.
- Téléphone : un nom long (« Desmarchelier ») se coupe au lieu de faire déborder le tableau (`overflow-wrap:anywhere`, césure française : `<html lang="fr">`). Le défaut existait déjà en v59 dans les résultats du 4 × 400.
- **Apps Script** (`backend/Code.gs`, à recoller puis redéployer en nouvelle version) : toutes les écritures d'un envoi en un seul appel au Sheet au lieu d'un par fiche (30 fiches d'un meeting : ~13 s → un appel) ; une ligne au JSON abîmé ne bloque plus l'envoi, elle est réécrite.
- Données (dans le Sheet, pas dans le code) : le 500 des filles du 16.12 était enregistré dans une séance « t500 », type inconnu de l'appli, donc invisible. Fusionné dans la séance 600 du 16.12 avec les passages aux 100 de la note ; la séance « t500 » est marquée supprimée (JSON gardé dans la ligne).
- Tests : `onglet-tests.test.js` (100 rapide / lent, bornes des passages 100 et 300), `backend.test.js` (un lot = une écriture, JSON abîmé, morceaux en trop vidés), téléphone : deux tableaux par 400 ; « Prénom N. ». 101 tests, tous verts.
- Non vérifié : un vrai téléphone (Chromium à 390 px) ; le Code.gs déployé (testé avec la feuille simulée).

## v59 — Tests : tableaux en colonnes sur téléphone, 600 aux 100 m

- **Téléphone** : les fiches de la v58 sont remplacées par des tableaux en colonnes (titres une fois en haut, une ligne par nageur). Les colonnes secondaires passent sur une ligne en petit sous le nageur, titre devant chaque valeur (`compactRows`, colonnes `th.x` ; `th.xh` masquées, `.dsk` masqués sur téléphone). En saisie, « Tous » donne un tableau par partie, empilés ; le 25 m en résultats et dans l'Historique : un tableau par nage. Plus rien à faire défiler de côté. L'ancien temps des colonnes « Dernier 400 » et « Temps 600 » n'est plus affiché sur téléphone : l'écart suffit.
- **600 aux 100 m** : passages cumulés à 100, 200, 300, 400, 500 et temps du 600 (nouveaux champs `c1`, `c3`, `c5` ; `s1`, `s2`, `t` inchangés, les anciens tests aux 200 restent lisibles). Saisie : sélecteur « Passages : Tous, 100 à 300, 400 à 600 » (téléphone : 100 à 300 par défaut), ligne sous chaque nageur avec les tranches, l'écart, l'allure. Passages contrôlés : entre 0,5 et 1,5 s par mètre, et toujours croissants.
- **Test non terminé** (sans temps du 600, p. ex. les filles arrêtées à 500 m le 16.12) : « non terminé · 500 m », temps et allure sur la distance nagée, tranches et écart entre les 100. Jamais comparé à un autre test (« Dernier test vs précédent », « vs test préc. ») ni utilisé dans le profil vitesse / endurance.
- Séance du 600 : Temps, Allure /100, Écart max–min (entre les 100, sinon les 200 ; seuils vert ≤ 1 s / orange > 2.5 s entre les 100), Tranches, vs test préc. (écart des 200, contre le dernier 600 terminé). Moyennes filles / garçons / groupe sur les mêmes colonnes.
- Tests : `tests/onglet-tests.test.js` (tranches, test non terminé, anciens tests aux 200, bornes des passages, exclusion de la comparaison) ; `tests/v40.e2e.test.js` : téléphone en colonnes, un tableau par 400 en « Tous », ligne sous le nageur, aucune sur ordinateur. 97 tests, tous verts.
- Non vérifié : un vrai téléphone (Chromium à 390 px, sans la police Barlow) ; les vraies données du 16.12 (simulées).
