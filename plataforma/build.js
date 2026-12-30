'use strict';
// Gera os bundles únicos (CSS/JS/logo inline) da PintsLar:
//   ../pintslar-cliente.html  -> loja pública do cliente
//   ../pintslar-painel.html   -> painel privado do Gustavo (com senha)
// Uso: node build.js   (a partir da pasta plataforma/)
const fs = require('fs');
const path = require('path');

const raiz = __dirname;
const destino = path.join(raiz, '..');
const css = fs.readFileSync(path.join(raiz, 'css/style.css'), 'utf8');
const logo = 'data:image/svg+xml;base64,' +
  fs.readFileSync(path.join(raiz, 'assets/pintslar-logo.svg')).toString('base64');

function bundle(entrada, saida) {
  let html = fs.readFileSync(path.join(raiz, entrada), 'utf8');
  html = html.replace('<link rel="stylesheet" href="css/style.css">',
    () => '<style>\n' + css + '\n</style>');
  html = html.replace('<link rel="stylesheet" href="css/painel.css">', () =>
    '<style>\n' + fs.readFileSync(path.join(raiz, 'css/painel.css'), 'utf8') + '\n</style>');
  html = html.split('assets/pintslar-logo.svg').join(logo);
  html = html.replace(/<script src="js\/([\w-]+)\.js"><\/script>/g, (m, nome) =>
    '<script>\n' + fs.readFileSync(path.join(raiz, 'js', nome + '.js'), 'utf8') +
    '\n</script>');
  if (html.includes('src="js/') || html.includes('href="css/'))
    throw new Error('Bundle ' + saida + ' ficou com referência externa.');
  fs.writeFileSync(path.join(destino, saida), html);
  console.log(saida, html.length, 'bytes');
}

bundle('cliente.html', 'pintslar-cliente.html');
bundle('painel.html', 'pintslar-painel.html');
