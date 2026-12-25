import { defineConfig } from "vite";
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";
import { renderPage } from "./api/og.js";
import { CONFIG_DEFAULTS, validateConfig } from "./src/js/config.js";
import { dressPage, homeOf } from "./src/js/home.js";

function musicManifestPlugin() {
  return {
    name: "music-manifest",
    config() {
      const dir = join(process.cwd(), "public", "music");
      let files = [];
      try {
        files = readdirSync(dir)
          .filter((f) => /\.(mp3|wav|ogg|m4a|flac)$/i.test(f))
          .map((f) => ({
            label: f.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "),
            url: `/music/${f}`,
          }));
      } catch {}
      return { define: { __LOCAL_MUSIC__: JSON.stringify(files) } };
    },
  };
}

// dist/_template.html keeps the {{og_*}} placeholders for api/og.js; the
// static dist/index.html gets them filled from the defaults, so a host that
// can't run api/og.js (Cloudflare Pages) still shows a proper link preview
function staticOgPlugin() {
  return {
    name: "static-og",
    apply: "build",
    closeBundle() {
      const index = join(process.cwd(), "dist", "index.html");
      copyFileSync(index, join(process.cwd(), "dist", "_template.html"));
      const cfg = validateConfig(CONFIG_DEFAULTS);
      writeFileSync(index, renderPage(readFileSync(index, "utf-8"), cfg));
    },
  };
}

// The 3D envelope is the first thing a guest sees, but main.js only asks for it
// once it has loaded and run itself: ask for both at the same time
function preloadEnvelopePlugin() {
  return {
    name: "preload-envelope",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, { path, bundle }) {
        const file = Object.keys(bundle || {}).find((f) => /envelope3d-.*\.js$/.test(f));
        if (path !== "/index.html" || !file) return;
        return [{ tag: "link", attrs: { rel: "modulepreload", crossorigin: true, href: `/${file}` }, injectTo: "head" }];
      },
    },
  };
}

// A browser shows nothing until the stylesheets in <head> are here. The loader brings
// its own, so the rest goes right behind it: what follows waits, the loader doesn't
function loaderFirstPlugin() {
  return {
    name: "loader-first",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, { path }) {
        if (path !== "/index.html") return;
        const sheets = [];
        const rest = html.replace(/\s*<link rel="stylesheet" crossorigin [^>]*>/g, (link) => (sheets.push(link), ""));
        const page = rest.replace(/<div id="page-loader"[\s\S]*?<\/div>/, (loader) => loader + sheets.join(""));
        if (page === rest) throw new Error("loader-first: no style sheet to move, or no loader");
        return page;
      },
    },
  };
}

// "/non" on the dev server: the groom's page, dressed as the server would send it
function devHomePlugin() {
  return {
    name: "dev-home",
    apply: "serve",
    transformIndexHtml: { order: "pre", handler: (html, { originalUrl }) => dressPage(html, homeOf(originalUrl)) },
  };
}

// /api/og-image?to= on the dev server, so /card previews the guest's own picture
function devOgImagePlugin() {
  return {
    name: "dev-og-image",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/og-image", async (req, res) => {
        const { default: handler } = await import("./api/og-image.js");
        const query = { to: new URL(req.url, "http://dev").searchParams.get("to") };
        res.status = (code) => ((res.statusCode = code), res);
        res.send = (body) => res.end(body);
        res.redirect = (code, url) => res.writeHead(code, { Location: url }).end();
        await handler({ query }, res);
      });
    },
  };
}

const GAS_URL =
  "https://script.google.com/macros/s/AKfycbx3xzXnYpTqjmhY7MjYrgQ03c_9TvtNgYtiP_afh9VbOTDt6E_8As_u32FSX7yKAoQG/exec";

export default defineConfig({
  plugins: [musicManifestPlugin(), staticOgPlugin(), preloadEnvelopePlugin(), loaderFirstPlugin(), devOgImagePlugin(), devHomePlugin()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.js"],
    include: ["tests/unit/**/*.test.js"],
    define: {
      __LOCAL_MUSIC__: JSON.stringify([]),
    },
    coverage: {
      provider: "v8",
      include: ["src/js/**/*.js"],
      exclude: [
        "src/js/music.js",
        "src/js/petals.js",
        "src/js/cursor-sparkle.js",
        "src/js/confetti.js",
        "src/js/parallax.js",
        "src/js/scroll-nav.js",
        "src/js/reveal.js",
        "src/js/fullscreen.js",
        "src/js/send-invites.js",
        // Covered by Playwright E2E, not unit tests
        "src/js/gallery.js",
        "src/js/display.js",
        "src/js/envelope.js",
        "src/js/share.js",
        "src/js/main.js",
        "src/js/qr.js",
        "src/js/rsvp-send-anim.js",
        "src/js/gb-composer-anim.js",
      ],
      reporter: ["text", "html"],
      thresholds: { lines: 60, functions: 60 },
    },
  },
  server: {
    // Tooling (e.g. preview harness) can assign a port via PORT; default 5173
    port: Number(process.env.PORT) || 5173,
    proxy: {
      "/api/upload-music": {
        target: GAS_URL,
        changeOrigin: true,
        rewrite: () => "",
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq, req) => {
            proxyReq.setHeader("Content-Type", "application/json");
            if (req.body) {
              const body = JSON.stringify({
                type: "music_upload",
                ...req.body,
              });
              proxyReq.setHeader("Content-Length", Buffer.byteLength(body));
              proxyReq.write(body);
            }
          });
        },
      },
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: "./index.html",
        card: "./card.html",
        display: "./display.html",
        gallery: "./gallery.html",
        admin: "./admin.html",
      },
    },
  },
  base: "./",
});
