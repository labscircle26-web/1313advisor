# 1313 LIC Advisor

A one-page website for an LIC insurance advisor. Plain HTML, CSS and JavaScript: no build step.

## Before you publish

Open `index.html` and edit the `CONFIG` block near the bottom with your own name, WhatsApp number (country code + digits, e.g. `919876543210`), email, city, LIC agent code and IRDAI licence number. Everything on the page updates from there.

## Put it online with GitHub Pages

1. Add `index.html` and `README.md` to the repo and push to `main`.
2. In the repo, go to Settings → Pages.
3. Under "Build and deployment", choose "Deploy from a branch", then branch `main` and folder `/ (root)`.
4. After a minute the site is live at `https://labscircle26-web.github.io/1313advisor/`.

## Compliance note

The footer disclaimers (independent agent site, "insurance is the subject matter of solicitation", read the brochure) are there on purpose. Keep them, and don't add return or bonus figures unless they come from LIC’s current official brochures.

## Other settings in the `CONFIG` block

- `about`: your short personal introduction for the About section.
- Add your portrait as `photo.jpg` in the same folder (square works best). Without it, your initials are shown.
- `reviews`: add only real reviews the customer has agreed to share. The section stays hidden while the list is empty.
- `formEndpoint`: optional. Create a free form at formspree.io, paste its URL here, and every enquiry also arrives in your email.
- `siteUrl`: change it if you use your own domain. Also update the URL in `robots.txt`, `sitemap.xml` and the `canonical` tag in `index.html`.
- Hindi and Punjabi cover the main headings, hero, calculators and contact form. Longer paragraphs are still in English.
