# nosa's world

My portfolio, told as a short film. Plain HTML, CSS and JavaScript, no build step.

Live at https://nosazomo.github.io/nosa.github.io/

## How it updates
- Every push to `main` redeploys the site to GitHub Pages (`.github/workflows/site.yml`).
- Every 3 hours the same workflow reads my Substack feed, puts the newest posts on the "how i think" page and redeploys.

## Run it locally
    npx serve .        # or: python3 -m http.server
