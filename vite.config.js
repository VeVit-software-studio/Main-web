import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

// Stránka je index.html a src/, soubory z public/ se jen zkopírují. Plugin přibalí Worker.
export default defineConfig({ plugins: [cloudflare()] });
