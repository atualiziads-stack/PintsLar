'use strict';
// Servidor estático local do MVP (Node puro, sem dependências).
// Uso: node server.js  ->  http://localhost:8080
const http = require('http');
const fs = require('fs');
const path = require('path');

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg'
};

const servidor = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const arquivo = path.join(__dirname, url === '/' ? 'index.html' : url);
  if (!arquivo.startsWith(__dirname)) { res.writeHead(403); return res.end('Proibido'); }
  fs.readFile(arquivo, (erro, conteudo) => {
    if (erro) { res.writeHead(404); return res.end('Não encontrado'); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' });
    res.end(conteudo);
  });
});

if (require.main === module) {
  const porta = process.env.PORT || 8080;
  servidor.listen(porta, () => console.log('MVP em http://localhost:' + porta));
}
module.exports = servidor;
