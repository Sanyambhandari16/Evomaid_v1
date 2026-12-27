# Evomaid S3 Ultra website

Single-page 3D product website for the Evomaid S3 Ultra window cleaning robot. Plain HTML, CSS and JavaScript, with no build step.

## Run it locally

The page uses JavaScript modules, so open it through a local server rather than by double-clicking the file:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Files

| Path | What it holds |
|---|---|
| `index.html` | Content, styles, registration form, fit check, search metadata and scroll logic |
| `scene.js` | The 3D robot, window, city view and scroll animation |
| `img/` | Photos and 3D textures |
| `vendor/` | three.js r170 (MIT licence) |

## Common edits

- **WhatsApp number:** search for `919594495111` in `index.html`. It appears in the page links and in the script.
- **Batch size:** search for `50` in the hero, registration section, closing section, metadata and WhatsApp message.
- **Text on each scroll step:** the `.ch` blocks in `index.html`.
- **Camera and robot movement:** the `K` list in `scene.js`.

The registration form opens WhatsApp with the details filled in. The site does not store registrations.

## Hosting

Upload the folder as it is to any static host. For GitHub Pages, choose Settings, Pages, then deploy from the `main` branch root.

## Before launch

- Replace the relative `og:image` with a full URL and add a canonical link once the domain is set.
- Add the Satoshi font files. Manrope is used until then.
- Test scrolling on real phones.
