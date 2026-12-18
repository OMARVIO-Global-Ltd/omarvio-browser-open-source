import { execSync } from 'child_process';
import fs from 'fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

function detectGitHubRepo(): string {
  const fromEnv = (process.env.OMARVIO_GITHUB_REPO || process.env.GITHUB_REPOSITORY || '').trim();
  if (fromEnv && fromEnv.includes('/')) {
    return fromEnv.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
  }
  try {
    const remote = execSync('git config --get remote.origin.url', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
    const match = remote.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/i);
    if (match && match[1]) return match[1];
  } catch {}
  return '';
}

function readBindingConfig(): {
  publicReleaseRepo?: string;
  releaseAssetName?: string;
  version?: string;
  versionCode?: number;
} {
  try {
    const bindingFile = path.resolve(import.meta.dirname, 'omarvio.binding.json');
    if (fs.existsSync(bindingFile)) {
      return JSON.parse(fs.readFileSync(bindingFile, 'utf8'));
    }
  } catch {}
  return {};
}

function omarvioApkManifestPlugin() {
  return {
    name: 'omarvio-apk-manifest',
    closeBundle() {
try {
        const distFile = path.resolve(import.meta.dirname, 'dist', 'apk-release.json');
        let existing: Record<string, unknown> = {};
        if (fs.existsSync(distFile)) {
          try {
            existing = JSON.parse(fs.readFileSync(distFile, 'utf8'));
          } catch {}
        }
        const binding = readBindingConfig();
        const explicitEnvRepo = (process.env.OMARVIO_PUBLIC_REPO || process.env.OMARVIO_GITHUB_REPO || '').trim();
        const boundRepo = (binding.publicReleaseRepo || '').trim();
        const existingRepo = typeof existing.repo === 'string' ? existing.repo.trim() : '';
        const detectedRepo =
          explicitEnvRepo ||
          boundRepo ||
          existingRepo ||
          detectGitHubRepo() ||
          'omarvio-live/omarvio.browser.apk';
        const assetName = (binding.releaseAssetName || 'omarvio-browser.apk').trim();
        const existingApkUrl = typeof existing.apkUrl === 'string' ? existing.apkUrl.trim() : '';
        const apkUrl =
          (process.env.OMARVIO_APK_URL || '').trim() ||
          existingApkUrl ||
          `https://github.com/${detectedRepo}/releases/latest/download/${assetName}`;

        const resolvedVersion =
          (typeof binding.version === 'string' && binding.version.trim()) ||
          (typeof existing.version === 'string' && existing.version.trim()) ||
          '';
        const resolvedVersionCode =
          (typeof binding.versionCode === 'number' && binding.versionCode > 0 && binding.versionCode) ||
          (typeof existing.versionCode === 'number' && existing.versionCode > 0 && existing.versionCode) ||
          0;
        if (!resolvedVersion || !resolvedVersionCode) {
          throw new Error('[vite] Missing version or versionCode in omarvio.binding.json');
        }

        if (detectedRepo || apkUrl) {
          fs.writeFileSync(
            distFile,
            JSON.stringify(
              {
                ...existing,
                repo: detectedRepo,
                apkUrl,
                version: resolvedVersion,
                versionCode: resolvedVersionCode,
                host: 'github-releases',
                updatedAt: new Date().toISOString(),
              },
              null,
              2
            ) + '\n'
          );
        }
      } catch {}
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [react(), tailwindcss(), omarvioApkManifestPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      hmr: false,
      watch: {
        ignored: [
          '**/android/**',
          '**/desktop/**',
          '**/dist/**',
          '**/.git/**',
        ],
      },
    },
    build: {
      target: 'es2020',
      minify: true,
      sourcemap: false,
      cssMinify: true,
      assetsInlineLimit: 4096,
      reportCompressedSize: false,
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (
              id.includes('node_modules/react') ||
              id.includes('node_modules/react-dom') ||
              id.includes('node_modules/scheduler')
            ) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) {
              return 'vendor-motion';
            }
            if (id.includes('src/engine/')) {
              return 'app-core';
            }
          },
        },
      },
    },
  };
});
