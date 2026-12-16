import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const types = {'.js':'text/javascript','.css':'text/css','.html':'text/html','.ico':'image/x-icon',
  '.json':'application/json','.txt':'text/plain'};
createServer(async (req,res) => {
  const pathname = new URL(req.url,'http://localhost').pathname;
  const file = pathname === '/' ? 'index.html' : pathname.slice(1);
  try {
    if (!/^[\w.-]+$/.test(file) || !types[extname(file)]) throw Error();
    const bytes = await readFile('dist/colorlab/browser/'+file);
    res.writeHead(200,{'Content-Type': types[extname(file)]});
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4173,'127.0.0.1');
