# QCM CEP (Android)

Une question à choix multiple, tirée des cartes CEP, s'affiche quand l'écran s'allume. Une bonne réponse
ouvre le déverrouillage habituel (code, empreinte). Une mauvaise montre la correction, puis une autre question.

- Questions : `assets/questions.json`. La première option est la bonne réponse, l'ordre est mélangé à l'affichage.
- Compiler : `build.sh` (sans Gradle, voir l'en-tête du script). Sortie : `QCM-CEP.apk`.
- Limite d'Android : aucune appli ne peut remplacer l'écran de verrouillage. Le bouton Accueil fait passer
  la question, qui revient au déverrouillage suivant tant qu'elle n'a pas été réussie.
