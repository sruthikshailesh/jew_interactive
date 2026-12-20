# Aurelia

A jewellery store where the visitor holds the light. Built for The UI Challenge.

    npm install
    npm run dev      # local
    npm run build    # static site in dist/

To host on Vercel, import the repo: it detects Vite and needs no settings.

## How it works

- `src/three/cuts.js` describes each stone as a set of facet planes.
- `src/three/gem.js` traces light through those planes in a shader: refraction, internal reflection and dispersion. Moving the planes re-cuts the stone live.
- `src/three/backdrop.js` draws the velvet and the spectrum thrown on it.
- `src/three/jewels.js` builds the bands, claws, halos, chain and ring box in code. Landing page photographs come from the Aurelia design kit; the dark bench, ring box and bracelet shots were rendered from these same models.
- `src/three/engine.js` holds the scroll keyframes, the light, dragging and the frame loop. Resolution drops automatically on slower machines.
- `src/App.jsx` is the page; `src/data.js` has the pieces, prices and colours.

Aurelia is a concept. Pieces, prices and weights are invented.
Fonts: Playfair Display, DM Sans and Marcellus (SIL Open Font License).
