import fs from 'fs';
import path from 'path';
import * as PDFLib from 'pdf-lib';
import pdfjsLib from 'pdfjs-dist/legacy/build/pdf.js';

const args = process.argv.slice(2);
const iSeparar = args.indexOf('--separar');
const separar = iSeparar >= 0 ? args.splice(iSeparar, 2)[1] : null;
const iOrdem = args.indexOf('--ordem');
const ordem = iOrdem >= 0 ? args.splice(iOrdem, 2)[1] : '';
if (!['', 'sku', 'varios'].includes(ordem)) { console.error('--ordem aceita sku ou varios'); process.exit(2); }
const [saida, ...entradas] = args;
const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const nucleo = html.match(/<script id="nucleo">([\s\S]*?)<\/script>/)[1];
const montar = new Function(nucleo + '\nreturn montar;')();
const arquivos = entradas.map(f => ({ nome: f.split('/').pop(), bytes: new Uint8Array(fs.readFileSync(f)) }));

let ocr = null;
async function lerTexto(imagem) {
  if (!ocr) {
    const { createWorker } = await import('tesseract.js');
    const cache = new URL('./.cache/', import.meta.url).pathname;
    fs.mkdirSync(cache, { recursive: true });
    ocr = await createWorker('eng', 1, { cachePath: cache });
  }
  return (await ocr.recognize(Buffer.from(imagem))).data.text;
}

const r = await montar(arquivos, { pdfjsLib, PDFLib, lerTexto, ordem });
if (ocr) await ocr.terminate();
fs.writeFileSync(saida, r.pdf);
if (separar) {
  fs.mkdirSync(separar, { recursive: true });
  const junto = await PDFLib.PDFDocument.load(r.pdf);
  for (const [i, c] of r.conferencia.entries()) {
    const doc = await PDFLib.PDFDocument.create();
    const [pagina] = await doc.copyPages(junto, [i]);
    doc.addPage(pagina);
    fs.writeFileSync(path.join(separar, `${c.venda}.pdf`), await doc.save());
  }
}
const { avisos, total, comFaixa, amazon, erros } = r;
console.log(JSON.stringify({ avisos, total, comFaixa, amazon, erros, vendas: r.conferencia.map(c => c.venda) }));
process.exit(erros || !total ? 1 : 0);
