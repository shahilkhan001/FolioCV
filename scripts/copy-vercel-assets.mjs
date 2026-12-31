import fs from 'node:fs';

if (!fs.existsSync('dist/index.html')) {
  console.error('Vite build output not found.');
  process.exit(1);
}

fs.rmSync('public', { recursive: true, force: true });
fs.cpSync('dist', 'public', { recursive: true });

console.log('Frontend assets prepared for Vercel.');
