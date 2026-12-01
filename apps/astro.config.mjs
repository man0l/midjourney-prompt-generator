import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import vercel from '@astrojs/vercel/serverless';

export default defineConfig({
  site: 'https://www.midjourney-prompt-generator.eu',
  output: 'server',
  adapter: vercel({ maxDuration: 30 }),
  integrations: [
    react(),
    tailwind({
      applyBaseStyles: false,
    }),
  ],
  vite: {
    define: {
      'process.browser': 'true',
    },
    ssr: {
      noExternal: ['react-router-dom', '@supabase/supabase-js'],
    },
  },
});