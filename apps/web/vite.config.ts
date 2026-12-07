import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api/proxy/sn19/ethereum': {
        target: 'https://rpc-eth.blockmachine.io',
        changeOrigin: true,
        rewrite: () => '/',
      },
      '/api/proxy/sn19/bnb': {
        target: 'https://rpc-bnb.blockmachine.io',
        changeOrigin: true,
        rewrite: () => '/',
      },
      '/api/proxy/sn19/bittensor': {
        target: 'https://rpc.blockmachine.io',
        changeOrigin: true,
        rewrite: () => '/',
      },
      '/api/proxy/sn6': {
        target: 'https://api.numinouslabs.io',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/proxy\/sn6/, ''),
      },
      '/api/proxy/sn34': {
        target: 'https://api.bitmind.ai',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/proxy\/sn34/, ''),
      },
      '/api/proxy/sn64': {
        target: 'https://llm.chutes.ai',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/proxy\/sn64/, ''),
      },
      '/api/proxy/sn22': {
        target: 'https://api.desearch.ai',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/proxy\/sn22/, ''),
      },
      '/api/proxy/sn13': {
        target: 'https://constellation.api.cloud.macrocosmos.ai',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/proxy\/sn13/, ''),
      },
    },
  },
});
