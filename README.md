# Ahsan Mubariz — Portfolio

A personal portfolio styled as a security-printed identity document: an engraved parallax landscape, generated guilloche, a real ICAO 9303 MRZ and a UV-light theme. Vite, semantic HTML, modern CSS (scroll-driven animations, View Transitions), GSAP and OGL. The engraved plates are in `src/assets/plates/`. It is configured for static deployment to GitHub Pages.

## Local development

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

## GitHub Pages

Push the repository to GitHub using `main` as the default branch. In **Settings → Pages**, choose **GitHub Actions** as the source. The included workflow builds and deploys `dist/` automatically.
