// Servidor local para probar sin desplegar: sirve /public y las funciones de /api
// imitando a Vercel. "localhost" cuenta como origen seguro, así que el push funciona.
//
//   npm run dev        → http://localhost:3000  (admin: /admin.html)
//
// Lee las variables de .env si existe. Si faltan las claves VAPID, genera unas
// temporales; si falta ADMIN_PASSWORD, usa "admin".
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import webpush from 'web-push';

const raiz = fileURLToPath(new URL('..', import.meta.url));

if (existsSync(join(raiz, '.env'))) {
  for (const linea of readFileSync(join(raiz, '.env'), 'utf8').split('\n')) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
  const k = webpush.generateVAPIDKeys();
  process.env.VAPID_PUBLIC_KEY = k.publicKey;
  process.env.VAPID_PRIVATE_KEY = k.privateKey;
  console.log('ℹ️  Claves VAPID temporales generadas (al reiniciar habrá que volver a suscribirse).');
}
process.env.ADMIN_PASSWORD ||= 'admin';

const { modo } = await import('../api/_lib.js');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // Adaptar res al estilo de Vercel: res.status(n).json(obj)
  res.status = (c) => ((res.statusCode = c), res);
  res.json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };

  try {
    if (url.pathname.startsWith('/api/')) {
      const nombre = url.pathname.slice(5).replace(/[^a-z]/g, '');
      const archivo = join(raiz, 'api', `${nombre}.js`);
      if (!nombre || !existsSync(archivo)) return res.status(404).json({ error: 'No existe' });
      let datos = '';
      for await (const t of req) datos += t;
      try { req.body = datos ? JSON.parse(datos) : {}; } catch { req.body = {}; }
      req.query = Object.fromEntries(url.searchParams);
      const { default: handler } = await import(pathToFileURL(archivo).href);
      return await handler(req, res);
    }

    const ruta = normalize(url.pathname === '/' ? '/index.html' : url.pathname).replace(/^(\.\.[/\\])+/, '');
    const contenido = await readFile(join(raiz, 'public', ruta));
    res.setHeader('Content-Type', tipos[extname(ruta)] ?? 'application/octet-stream');
    res.end(contenido);
  } catch (e) {
    if (e.code === 'ENOENT') { res.statusCode = 404; return res.end('No encontrado'); }
    console.error(e);
    res.statusCode = 500;
    res.end('Error');
  }
}).listen(process.env.PORT || 3000, () => {
  const p = process.env.PORT || 3000;
  console.log(`\n  Página pública: http://localhost:${p}`);
  console.log(`  Administrador:  http://localhost:${p}/admin.html  (contraseña: ${process.env.ADMIN_PASSWORD === 'admin' ? 'admin' : 'la de .env'})`);
  console.log(`  Almacenamiento: ${modo}\n`);
});
