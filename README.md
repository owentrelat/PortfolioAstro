# Portfolio — Astro, Tailwind CSS et Three.js

La page d'accueil présente le portfolio dans un studio 3D interactif. La molette
permet de parcourir les projets ; les flèches gauche/droite changent le filtre
dans le même sens. Entrée ouvre un projet, Échap ferme sa fiche et F passe au
filtre suivant.

## Installation

```sh
npm install
npm run dev
```

Le site est alors disponible sur http://localhost:4321

## Déploiement sur GitHub Pages

Le dépôt `owentrelat/PortfolioAstro` est configuré pour être publié automatiquement
sur `https://owentrelat.github.io/PortfolioAstro/` à chaque push sur la branche
`main`. Après avoir envoyé le code sur GitHub, activez **Settings → Pages → Build
and deployment → GitHub Actions**. Le résultat du déploiement est visible dans
l'onglet **Actions** du dépôt.

## Structure

```text
src/
├── components/
│   └── StudioScene.astro   # Scène immersive de la page d'accueil
├── data/
│   └── studio-projects.ts  # Projets visibles dans le studio 3D
├── database/
│   └── projects.json        # Les données de vos projets
├── layouts/
│   └── Layout.astro         # Structure commune (head, nav, footer)
├── pages/
│   ├── index.astro          # Page d'accueil            → /
│   └── projets/
│       ├── index.astro      # Liste des projets         → /projets
│       └── [slug].astro     # Page d'un projet          → /projets/projet-1
├── scripts/
│   └── studio-scene.ts     # Interactions et rendu Three.js
└── styles/
    └── global.css           # Import de Tailwind
```

Pour modifier les écrans de la page d'accueil, éditez `src/data/studio-projects.ts`.
Les pages `/projets` continuent d'utiliser `src/database/projects.json`.

## Ajouter un projet

Ajoutez un objet dans `src/database/projects.json`. Le champ `slug` sert à construire
l'URL de la page du projet : il doit être unique, en minuscules, sans espaces ni accents.

```json
{
    "slug": "mon-nouveau-projet",
    "name": "Mon nouveau projet",
    "description": "Description du projet.",
    "image": "https://placehold.co/600x400",
    "technologies": ["Astro", "Tailwind"]
}
```

La page `/projets/mon-nouveau-projet` est générée automatiquement.

## Commandes

| Commande          | Action                                    |
| :---------------- | :---------------------------------------- |
| `npm run dev`     | Lance le serveur de développement         |
| `npm run check`   | Vérifie les fichiers Astro et TypeScript   |
| `npm run build`   | Génère le site final dans `./dist/`       |
| `npm run preview` | Prévisualise le site généré               |

## Documentation

- Astro : https://docs.astro.build
- Tailwind CSS : https://tailwindcss.com/docs
