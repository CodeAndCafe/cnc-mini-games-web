import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import fs from 'node:fs';
import path from 'node:path';
import { type Plugin, defineConfig } from 'vite';

const VIRTUAL_I18N_SSR_RESOURCES = 'virtual:i18n-ssr-resources';
const RESOLVED_I18N_SSR_RESOURCES = `\0${VIRTUAL_I18N_SSR_RESOURCES}`;

function cncMiniGamesVirtualModulesPlugin(): Plugin {
  return {
    name: 'cnc-minigames-virtual-modules',
    resolveId(id) {
      if (id === VIRTUAL_I18N_SSR_RESOURCES) {
        return RESOLVED_I18N_SSR_RESOURCES;
      }
      return null;
    },
    load(id, options) {
      const isSsr = this.environment?.name === 'ssr' || Boolean(options?.ssr);
      if (id === RESOLVED_I18N_SSR_RESOURCES) {
        if (isSsr) {
          return [
            "import en from '/src/locales/en.json';",
            "import ja from '/src/locales/ja.json';",
            "import vi from '/src/locales/vi.json';",
            'export default { en: { translation: en }, vi: { translation: vi }, ja: { translation: ja } };',
          ].join('\n');
        }
        return 'export default {};\n';
      }
      return null;
    },
  };
}

function pruneNitroServerNodeModules(serverDir: string): void {
  const nmDir = path.join(serverDir, 'node_modules');
  if (!fs.existsSync(nmDir)) return;

  const walkPrune = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkPrune(fullPath);
        try {
          if (fs.readdirSync(fullPath).length === 0) {
            fs.rmdirSync(fullPath);
          }
        } catch {
          // Ignore non-empty dir cleanup races
        }
        continue;
      }
      if (
        entry.name.endsWith('.map') ||
        entry.name.endsWith('.d.ts') ||
        entry.name.endsWith('.d.cts') ||
        entry.name.endsWith('.d.mts') ||
        entry.name.endsWith('.LEGAL.txt') ||
        /^README(?:\.md)?$/i.test(entry.name)
      ) {
        fs.unlinkSync(fullPath);
      }
    }
  };

  walkPrune(nmDir);
}

const STATIC_ROOT_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=2592000, stale-while-revalidate=31536000',
  'X-Content-Type-Options': 'nosniff',
};

const IMMUTABLE_ASSET_HEADERS = {
  'Cache-Control': 'public, max-age=31536000, immutable',
  'X-Content-Type-Options': 'nosniff',
};

export default defineConfig({
  plugins: [
    cncMiniGamesVirtualModulesPlugin(),
    tanstackStart(),
    viteReact(),
    nitro({
      preset: 'node-server',
      compressPublicAssets: {
        gzip: true,
        brotli: true,
      },
      hooks: {
        compiled(nitroInstance) {
          pruneNitroServerNodeModules(nitroInstance.options.output.serverDir);
        },
      },
      routeRules: {
        '/assets/**': { headers: IMMUTABLE_ASSET_HEADERS },
        '/minigames/**': { headers: IMMUTABLE_ASSET_HEADERS },
        '/s.svg': { headers: IMMUTABLE_ASSET_HEADERS },
        '/icon.png': { headers: STATIC_ROOT_CACHE_HEADERS },
        '/apple-icon.png': { headers: STATIC_ROOT_CACHE_HEADERS },
        '/favicon.ico': { headers: STATIC_ROOT_CACHE_HEADERS },
      },
    }),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  environments: {
    client: {
      build: {
        sourcemap: false,
        rolldownOptions: {
          output: {
            codeSplitting: {
              minSize: 8000,
              groups: [
                {
                  name: 'vendor-react',
                  test: /[\\/]node_modules[\\/](react|react-dom|scheduler|use-sync-external-store)[\\/]/,
                  priority: 30,
                  includeDependenciesRecursively: false,
                },
                {
                  name: 'vendor-tanstack',
                  test: /[\\/]node_modules[\\/](@tanstack[\\/](router-core|react-router|start-client-core|history|store|react-store)|seroval|seroval-plugins|cookie-es)[\\/]/,
                  priority: 25,
                  includeDependenciesRecursively: false,
                },
                {
                  name: 'vendor-icons',
                  test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
                  priority: 20,
                  includeDependenciesRecursively: false,
                },
                {
                  name: 'app-shell',
                  tags: ['$initial'],
                  priority: 10,
                  includeDependenciesRecursively: false,
                },
              ],
            },
          },
        },
      },
    },
    ssr: {
      build: {
        rolldownOptions: {
          input: './src/server.ts',
        },
      },
    },
  },
});
