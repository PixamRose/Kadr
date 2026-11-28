<p align="center"><img src="icon.svg" width="110" alt="Kadr"></p>

# Kadr — logiciel de montage vidéo

Application Windows (Tauri v2 : Rust + interface web) pour monter des vidéos simplement, avec beaucoup d'options pour le texte et les effets.

![Rust](https://img.shields.io/badge/Rust-000?logo=rust) ![Tauri](https://img.shields.io/badge/Tauri_2-24C8D8?logo=tauri&logoColor=white) ![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=000) ![FFmpeg](https://img.shields.io/badge/FFmpeg-007808?logo=ffmpeg&logoColor=white) ![WebGL2](https://img.shields.io/badge/WebGL2-990000?logo=webgl&logoColor=white)

## Télécharger

L'installateur Windows est disponible dans les [Releases](../../releases/latest) (`Kadr_1.3.0_x64-setup.exe`). FFmpeg doit être installé (voir Prérequis).

## Fonctionnalités

- **Accueil** : projets récents avec miniature, nouveau projet par format (16:9, 9:16, 1:1, 4:5, 21:9, 4:3), dupliquer, supprimer, ouvrir un fichier `.kadr`
- **Sauvegarde automatique** de chaque modification, plus « Enregistrer une copie (.kadr) »
- **Import** : bouton, glisser-déposer depuis l'Explorateur (dans la timeline : placement direct), tous formats lus par FFmpeg (MOV, MKV, AVI, HEVC…)
- **Préparation des médias** : copie optimisée (proxy H.264) pour une lecture fluide, avec forme d'onde audio calculée en Rust
- **Timeline** multipiste : déplacer, rogner, diviser, dupliquer, aimantation, masquer ou couper le son d'une piste, menu clic droit, détacher l'audio
- **Aperçus au survol** : effets, transitions, filtres, styles de texte, éléments et animations s'animent avant d'être ajoutés
- **Texte** : 39 styles, 25 polices intégrées, dégradé 2-3 couleurs, double contour, relief 3D, ombre longue, texte courbé, karaoké, curseur, reflet brillant, 29 animations d'entrée/sortie, 18 boucles, sous-titres en lot
- **Éléments** : 16 formes (flèches, cadres, bulles, surligneur, barre de progression…)
- **Effets** : 62 effets, 19 transitions, 27 filtres, ajustements (netteté, délavé, température…)
- **Clips** : masques (cercle, cœur, étoile…), bordure, ombre portée, recadrage, fond vert (incrustation), mouvement automatique (Ken Burns), arrêt sur image, suppression avec comblement, copier/coller des réglages
- **Aperçu** : grille des tiers et zones sûres TikTok / Reels
- **Vignettes animées** partout (effets, transitions, textes, éléments, animations, mouvements) + aperçu agrandi au survol
- **Suivi d'objet** : un texte, un sticker, une forme ou une censure suit un objet de la vidéo (analyse image par image)
- **Stickers** emoji et **censure** (flou, pixels, bandeau noir)
- **Timeline** : pistes redimensionnables, bande d'images réelle des vidéos, aimant réglable avec repère, placement automatique contre le clip voisin
- **Import rapide** : vidéos H.264 et HEVC (iPhone) lues directement sans copie ni conversion, sinon conversion 100 % carte graphique (NVIDIA) ou GPU Intel/AMD, forme d'onde calculée en arrière-plan, bande d'images par images clés, sons MP3/AAC/WAV utilisés tels quels
- **Rendu neuronal (style DLSS 5)** : réglages Intensité, Nombre de passes (1 à 8), Structure (micro-détails, micro-ombres) et Lumière et ton, + présets DLSS 5 / ×3 / ×4 / Portrait
- **Génération d'images ×2 / ×3 / ×4 (style DLSS 4)** à l'export : interpolation compensée en mouvement sur la carte graphique (WebGL2)
- **Défilement fluide** : plus d'écran noir quand on déplace la tête de lecture
- **Sélection multiple** : cadre de sélection à la souris (timeline et aperçu), Ctrl + clic pour ajouter/retirer, Maj + clic pour une plage, Ctrl + A, déplacer / dupliquer / supprimer / coller les réglages en groupe
- **Numéro de version** affiché sur l'accueil, dans le titre de la fenêtre et dans le nom de l'installateur
- **Aperçu à la résolution du projet** (2K par défaut) et export par défaut dans la même résolution et à 60 i/s si la vidéo l'est ; mode « aperçu allégé »
- **Filtre « Ultra HD (style DLSS) »** : netteté par passe-haut calculée sur la carte graphique + 15 nouveaux présets + filtres perso enregistrables
- **Stickers 3D** : 72 emojis Fluent Emoji 3D (Microsoft, licence MIT) intégrés hors ligne
- **Bonus** : marqueurs (M), détection des temps forts de la musique, lecture inversée, réduction de bruit et voix claire à l'export, raccourcis J/K/L, hauteur des pistes (Ctrl + Maj + molette, Ctrl + / −)
- **Export par destination** (YouTube, Shorts, TikTok, Reels, Instagram, X, Facebook, Discord…) : adaptation du format (fond flou, bandes noires, recadrage), taille maximale du fichier, export d'un extrait, volume normalisé à -14 LUFS, ouverture de la page de publication
- **Export** (Rust + FFmpeg, image par image, plus rapide que le temps réel) : MP4 H.264, MP4 H.265, WebM VP9, GIF, MP3, jusqu'en 4K, de 24 à 60 i/s

## Prérequis

- Rust, Node.js, Visual Studio Build Tools (C++)
- FFmpeg : `winget install Gyan.FFmpeg` (Kadr le trouve dans le PATH ou dans le dossier WinGet)

## Commandes

```powershell
npm install        # une seule fois
npm run dev        # lancer en mode développement
npm run build      # créer l'installateur (.exe) dans le dossier bundle/nsis
```

## Structure

- `src/` : interface (index.html, style.css, app.js, fonts/)
- `src-tauri/src/lib.rs` : partie Rust (préparation des médias, projets, export FFmpeg, protocole `media://` pour lire les fichiers locaux)

Les projets sont enregistrés dans `%APPDATA%\fr.kadr.montage\projets` et le cache des médias dans `%LOCALAPPDATA%\fr.kadr.montage\cache`.

