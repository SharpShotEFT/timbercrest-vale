import { defineConfig } from 'vite';

// base './' keeps every asset relative so dist/ works standalone and under any sub-path.
export default defineConfig({
  base: './',
});
