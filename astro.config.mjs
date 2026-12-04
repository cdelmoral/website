import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwind from "@astrojs/tailwind";

const styleGuide = {
  name: "editorial-style-guide",
  hooks: {
    "astro:config:setup": ({ command, injectRoute }) => {
      if (command === "dev") {
        injectRoute({ pattern: "/style-guide/", entrypoint: "./src/dev/style-guide.astro" });
      }
    },
  },
};

export default defineConfig({
  site: "https://cdelmoral.me",
  integrations: [mdx(), sitemap(), tailwind(), styleGuide],
});
