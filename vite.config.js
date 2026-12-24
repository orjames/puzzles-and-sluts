import { defineConfig } from 'vite';

export default defineConfig({
  base: '/puzzles-and-sluts/',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 4096,
    rollupOptions: {
      output: {
        manualChunks: {
          chartjs: ['chart.js'],
          leagueData: ['./src/data/leagueData.json'],
        },
      },
    },
  },
});
