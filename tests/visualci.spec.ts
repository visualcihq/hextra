import { test } from "@playwright/test";
import { readFileSync } from "node:fs";

// Screenshots of the docs site's pages in light and dark mode, written to
// VISUALCI_OUT for VisualCI to compare with the approved versions. Pages
// with players or external content (asciinema, OpenAPI, Jupyter, showcase)
// are left out because they change between runs.
const PAGES = [
  "/",
  "/about/",
  "/blog/markdown/",
  "/docs/",
  "/docs/getting-started/",
  "/docs/guide/",
  "/docs/guide/organize-files/",
  "/docs/guide/configuration/",
  "/docs/guide/markdown/",
  "/docs/guide/syntax-highlighting/",
  "/docs/guide/latex/",
  "/docs/guide/deploy-site/",
  "/docs/guide/shortcodes/",
  "/docs/guide/shortcodes/callout/",
  "/docs/guide/shortcodes/cards/",
  "/docs/guide/shortcodes/details/",
  "/docs/guide/shortcodes/filetree/",
  "/docs/guide/shortcodes/icon/",
  "/docs/guide/shortcodes/steps/",
  "/docs/guide/shortcodes/tabs/",
  "/docs/guide/shortcodes/term/",
  "/docs/guide/shortcodes/others/",
  "/docs/advanced/",
  "/docs/advanced/multi-language/",
  "/docs/advanced/customization/",
];

const out = process.env.VISUALCI_OUT;

for (const scheme of ["light", "dark"] as const) {
  for (const path of PAGES) {
    test(`${scheme} ${path}`, async ({ page }) => {
      test.skip(!out, "VISUALCI_OUT is not set");
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      // Images from other sites (picsum.photos sends a random photo each time)
      // get the same local image, so they don't change between runs
      const placeholder = readFileSync("docs/static/images/card-image-unprocessed.jpg");
      await page.route(/^https?:\/\/(?!localhost)/, (route) =>
        route.request().resourceType() === "image"
          ? route.fulfill({ body: placeholder, contentType: "image/jpeg" })
          : route.continue(),
      );
      await page.goto(path, { waitUntil: "networkidle" });
      // Load lazy images too, so a full-page screenshot doesn't catch one half-loaded
      await page.evaluate(async () => {
        const images = Array.from(document.images);
        for (const img of images) img.loading = "eager";
        await Promise.all(
          images.map((img) =>
            img.complete ? img.decode().catch(() => {}) : new Promise((done) => {
              img.addEventListener("load", done, { once: true });
              img.addEventListener("error", done, { once: true });
            }),
          ),
        );
        await document.fonts.ready;
      });
      const name = path === "/" ? "home" : path.replace(/^\/|\/$/g, "").replace(/\//g, "_");
      await page.screenshot({
        path: `${out}/${name}-${scheme}.png`,
        fullPage: true,
        animations: "disabled",
      });
    });
  }
}
