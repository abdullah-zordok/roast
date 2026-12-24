import { createServer, defineConfig } from "vite";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

// Render the actual guest storefront, including the bag artwork. Vite's SSR
// loader handles the same TSX, styles and dependencies as the client build.
export default defineConfig({
  plugins: [
    {
      name: "roast-guest-home",
      apply: "build",
      async transformIndexHtml(html) {
        const compiler = await createServer({
          configFile: false,
          server: { middlewareMode: true, hmr: false, watch: null },
          optimizeDeps: { noDiscovery: true },
        });
        try {
          const { App } = await compiler.ssrLoadModule("/main.tsx");
          const home = renderToString(createElement(App));
          if (!home.includes('class="film"'))
            throw Error("Missing guest storefront");
          return html.replace(
            "<!-- guest-home -->",
            () => `
    <template id="guest-home">${home}</template>
    <script>
      (() => {
        const template = document.getElementById("guest-home");
        try {
          if (location.pathname !== "/" || localStorage.getItem("roast.v1") !== null ||
              sessionStorage.getItem("roast.v1.pending") !== null) return;
          const root = document.getElementById("root");
          const retry = root.querySelector("button");
          retry.id = "home-retry";
          root.before(retry);
          root.replaceChildren(template.content);
          // With less motion the film is a set of pictures. Lay it out that way from the first paint.
          if (matchMedia("(prefers-reduced-motion: reduce)").matches)
            root.querySelector(".film").classList.add("f-calm");
          root.dataset.home = "";
          // Anchors already work natively. Keep early taps on the menu or slider.
          const clicks = [];
          const capture = event => {
            const button = event.target.closest("button");
            if (button) clicks.push(button);
          };
          root.addEventListener("click", capture);
          root.addEventListener("roast-ready", () => {
            root.removeEventListener("click", capture);
            retry.remove();
            clicks.forEach(button => { if (button.isConnected) button.click() });
          }, { once: true });
        } catch {
          // Storage unavailable. Let the standard client handle recovery.
        } finally {
          template.remove();
        }
      })();
    </script>`,
          );
        } finally {
          await compiler.close();
        }
      },
    },
  ],
});
