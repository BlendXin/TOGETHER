# BlendX Automations — website

Interactive 3D website for **BlendX Automations**, Authorized Distributor and Sales & Service Partner for **EazyVend** in South India.

The 3D EazyVend MAX machine is built in code with [three.js](https://threejs.org) (vendored in `vendor/`, no build step).
Scrolling through **How it works** moves the camera, opens the machine (X-ray) and plays each step. Visitors can also order a drink on the 3D touchscreen, open the machine and tap any part to see it working, rotate by dragging, and zoom with +/−, pinch or Ctrl+scroll.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. A web server is needed; opening `index.html` as a file will not load the 3D module.

## Where to edit

| What | File |
| --- | --- |
| Text, specs, warranty, contact details | `index.html` |
| Colours, fonts, layout | `styles.css` (`:root` variables at the top) |
| 3D machine, animation, camera angles per section | `main.js` (`VIEWS`, `applyCycle`) |
| Logo | `assets/blendx-logo-white.png` / `assets/blendx-logo-black.png` |

Each section's `data-view` attribute picks the camera angle from `VIEWS` in `main.js`.

## Deploy

It is a static site: upload the folder to any static host (Netlify, Vercel, GitHub Pages, Cloudflare Pages, or your own hosting).
