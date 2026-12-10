import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3001);
const file = process.env.DATA_FILE ?? path.join(path.dirname(fileURLToPath(import.meta.url)), 'data.json');
const adminUser = process.env.ADMIN_USER ?? 'admin';
const adminPassword = process.env.ADMIN_PASSWORD ?? 'mesalista2026';
const { server } = createApp({ file, adminUser, adminPassword });

server.listen(port, () => {
  console.log(`API de MesaLista en http://localhost:${port}  (datos: ${file})`);
  console.log('Frontend: pon window.MESALISTA_API = "http://localhost:' + port + '" en public/config.js');
  if (!process.env.ADMIN_PASSWORD) {
    console.warn('AVISO: usando el usuario y la contraseña de demostración (admin / mesalista2026). Define ADMIN_USER y ADMIN_PASSWORD para cambiarlos.');
  }
});
