import fs from 'fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const nucleo = html.match(/<script id="nucleo">([\s\S]*?)<\/script>/)[1];
const { lerDanfe } = new Function(nucleo + '\nreturn { lerDanfe };')();

const layoutAntigo = `CHAVE DE ACESSO
35261136959020000131550050000000131300000130
NATUREZA DA OPERAÇÃO
Venda Fora do Estado
NOME/RAZÃO SOCIAL
Cliente Antigo
DATA DE EMISSÃO
17/11/2026
Pedido Amazon 701-8992938-5266652 DOCUMENTO EMITIDO`;

const layoutIbsCbs = `CHAVE DE ACESSO
3526 1136 9590 2000 0131 5500 5000 0000 1413 0000 014
Consulte a autenticidade no portal nacional da NF-e www.nfe.fazenda.gov.br/portal
NATUREZA DA OPERAÇÃO
Venda Fora do Estado
NOME / RAZÃO SOCIAL
Cliente Novo
DATA DE EMISSÃO
18/11/2026
Pedido Amazon 701-0014700-5515426 DOCUMENTO EMITIDO`;

test('layout antigo da DANFE', () => {
  const d = lerDanfe(layoutAntigo);
  assert.equal(d.chave, '35261136959020000131550050000000131300000130');
  assert.equal(d.nf, '13');
  assert.equal(d.destinatario, 'Cliente Antigo');
  assert.equal(d.valida, true);
});

test('layout com IBS/CBS: chave com espaços e cortada no último dígito', () => {
  const d = lerDanfe(layoutIbsCbs);
  assert.equal(d.chave, '35261136959020000131550050000000141300000145');
  assert.equal(d.nf, '14');
  assert.equal(d.serie, '5');
  assert.equal(d.pedido, '701-0014700-5515426');
  assert.equal(d.emissao, '18/11/2026');
  assert.equal(d.destinatario, 'Cliente Novo');
  assert.equal(d.valida, true);
});

const chaveEmDuasLinhas = `CHAVE DE ACESSO
3526 1136 9590 2000 0131 5500 5000 0000 1513
0000 0150
Consulte a autenticidade no portal nacional da NF-e www.nfe.fazenda.gov.br/portal
NATUREZA DA OPERAÇÃO
Venda Fora do Estado
NOME / RAZÃO SOCIAL
Cliente Natal
DATA DE EMISSÃO
18/11/2026
Pedido Amazon 701-8831354-1380231 DOCUMENTO EMITIDO`;

test('layout com IBS/CBS: chave quebrada em duas linhas', () => {
  const d = lerDanfe(chaveEmDuasLinhas);
  assert.equal(d.chave, '35261136959020000131550050000000151300000150');
  assert.equal(d.nf, '15');
  assert.equal(d.valida, true);
});

const { produtosDaDanfe, pedidoNoTexto, montar } = new Function(nucleo + '\nreturn { produtosDaDanfe, pedidoNoTexto, montar };')();

const danfeAmazon = (pedido, observacao, itens) => `CHAVE DE ACESSO
3526 1136 9590 2000 0131 5500 5000 0000 1813
0000 0187
NATUREZA DA OPERAÇÃO
Venda Dentro do Estado
NOME / RAZÃO SOCIAL
Cliente Teste
DATA DE EMISSÃO
21/11/2026
DADOS DOS PRODUTOS / SERVIÇOS
DESCRIÇÃO DO PRODUTO / SERVIÇO CST / CFOP QTD / UN VLR UNIT VLR TOTAL BASES DE CÁLCULO ALÍQUOTAS VALOR DOS TRIBUTOS
${itens}
DADOS ADICIONAIS
INFORMAÇÕES COMPLEMENTARES
Pedido Amazon ${pedido}${observacao} DOCUMENTO EMITIDO POR ME OU EPP OPTANTE PELO SIMPLES
NACIONAL. NAO GERA DIREITO A CREDITO FISCAL DE ICMS, ISS E IPI.`;

const itemCopos = `2000000000005 - Conjunto 6 Copos 300ml
Nadir Poema
[NCM 70133700]
CST . . . . . . . .
CFOP . . . . . . . .
1,000
[UN]
25,53 25,53 ICMS . . . . . . . .
IBS / CBS . . . . . . . .`;

const itemTacas = `2000000000001 - Kit 6 Tacas de Vidro Nadir
[NCM 70133700]
CST . . . . . . . .
2,000
[UN]
30,00 60,00 ICMS . . . . . . . .`;

test('DANFE da Amazon: produto, quantidade e SKU das Observações', () => {
  const d = lerDanfe(danfeAmazon('702-1234567-7654321', ' SKU 610022', itemCopos));
  assert.equal(d.pedido, '702-1234567-7654321');
  assert.deepEqual(produtosDaDanfe(d), [{ sku: '610022', qtd: 1, linhas: ['1 un · Conjunto 6 Copos 300ml Nadir Poema · SKU 610022'] }]);
});

test('DANFE da Amazon com dois produtos e dois SKUs', () => {
  const d = lerDanfe(danfeAmazon('702-1234567-7654321', ' SKU 610022, KIT-TACAS-6', itemCopos + '\n' + itemTacas));
  assert.deepEqual(produtosDaDanfe(d).map(p => p.linhas[0]), [
    '1 un · Conjunto 6 Copos 300ml Nadir Poema · SKU 610022',
    '2 un · Kit 6 Tacas de Vidro Nadir · SKU KIT-TACAS-6',
  ]);
});

test('DANFE antiga sem SKU: só o produto e a quantidade', () => {
  const d = lerDanfe(danfeAmazon('702-1234567-7654321', '', itemCopos));
  assert.deepEqual(produtosDaDanfe(d), [{ sku: '', qtd: 1, linhas: ['1 un · Conjunto 6 Copos 300ml Nadir Poema'] }]);
});

test('número de SKUs diferente do número de produtos: sem SKU', () => {
  const d = lerDanfe(danfeAmazon('702-1234567-7654321', ' SKU 610022', itemCopos + '\n' + itemTacas));
  assert.deepEqual(produtosDaDanfe(d).map(p => p.sku), ['', '']);
});

test('pedido no texto do OCR, mesmo com "Order 1D"', () => {
  assert.equal(pedidoNoTexto('R 01000000\nOrder 1D: 702-7777777-1234567 S*tentati'), '702-7777777-1234567');
  assert.equal(pedidoNoTexto('Order ID: 702-777O777-1234567'), null);
  assert.equal(pedidoNoTexto('702-7777777-1234567 702-1111111-2222222'), null);
});

test('pedido da etiqueta Total Express, com traço longo e espaços', () => {
  assert.equal(pedidoNoTexto('Order Id 701-—6963693 — 3448200'), '701-6963693-3448200');
  assert.equal(pedidoNoTexto('Order Id 701 – 6963693 – 3448200'), '701-6963693-3448200');
  assert.equal(pedidoNoTexto('Order Id 701 — 696369 — 3448200'), null);
});

import { createRequire } from 'module';
import zlib from 'zlib';
const requerer = createRequire(import.meta.url);
const pdfjsLib = requerer('pdfjs-dist/legacy/build/pdf.js');
const PDFLib = requerer('pdf-lib');

function png(largura, altura) {
  const crc = b => { const c = Buffer.alloc(4); c.writeUInt32BE(zlib.crc32(b)); return c; };
  const bloco = (tipo, dados) => { const t = Buffer.concat([Buffer.from(tipo), dados]); const n = Buffer.alloc(4); n.writeUInt32BE(dados.length); return Buffer.concat([n, t, crc(t)]); };
  const cab = Buffer.alloc(13);
  cab.writeUInt32BE(largura, 0); cab.writeUInt32BE(altura, 4); cab[8] = 8; cab[9] = 0;
  const linhas = Buffer.alloc((largura + 1) * altura, 200);
  for (let y = 0; y < altura; y++) linhas[y * (largura + 1)] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', cab), bloco('IDAT', zlib.deflateSync(linhas)), bloco('IEND', Buffer.alloc(0))]);
}

async function pdfDeImagens(n) {
  const doc = await PDFLib.PDFDocument.create();
  const img = await doc.embedPng(png(60, 90));
  for (let i = 0; i < n; i++) doc.addPage([595, 842]).drawImage(img, { x: 17, y: 0, width: 561, height: 842 });
  return doc.save();
}

async function pdfDeTexto(texto) {
  const doc = await PDFLib.PDFDocument.create();
  const fonte = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const pagina = doc.addPage([595, 842]);
  texto.split('\n').forEach((l, i) => pagina.drawText(l, { x: 20, y: 820 - i * 12, size: 8, font: fonte }));
  return doc.save();
}

const danfePdf = async pedido => ({ nome: `danfe-${pedido}.pdf`, bytes: await pdfDeTexto(`DANFE\n${danfeAmazon(pedido, ' SKU 610022', itemCopos)}`) });

test('lote da Amazon: o pedido de cada página vem do OCR e precisa bater com uma DANFE', async () => {
  const lidos = ['Order ID: 702-1111111-1111111', 'Order 1D: 702-2222222-2222222'];
  const imagens = [];
  const r = await montar([
    { nome: 'lote.pdf', bytes: await pdfDeImagens(2) },
    await danfePdf('702-1111111-1111111'),
    await danfePdf('702-2222222-2222222'),
  ], { pdfjsLib, PDFLib, lerTexto: async img => { imagens.push(img); return lidos.shift(); } });
  assert.equal(r.erros, 0);
  assert.equal(r.amazon, 2);
  assert.equal(r.comFaixa, 2);
  assert.deepEqual(r.conferencia.map(c => c.venda), ['702-1111111-1111111', '702-2222222-2222222']);
  assert.deepEqual(r.conferencia[0].produtos.map(p => p.sku), ['610022']);
  assert.equal(imagens.length, 2);
  assert.equal(new TextDecoder().decode(imagens[0].slice(0, 2)), 'P5');
});

test('lote da Amazon: pedido lido sem DANFE no PDF é erro', async () => {
  const r = await montar([
    { nome: 'lote.pdf', bytes: await pdfDeImagens(1) },
    await danfePdf('702-1111111-1111111'),
  ], { pdfjsLib, PDFLib, lerTexto: async () => 'Order ID: 702-9999999-9999999' });
  assert.ok(r.erros > 0);
  assert.ok(r.avisos.some(a => a.includes('702-9999999-9999999')));
});

test('lote da Amazon sem OCR é erro, e nada sai para a página', async () => {
  const r = await montar([{ nome: 'lote.pdf', bytes: await pdfDeImagens(2) }], { pdfjsLib, PDFLib });
  assert.ok(r.erros > 0);
  assert.equal(r.total, 0);
});

test('etiqueta com o pedido no nome do arquivo não usa o OCR', async () => {
  const doc = await PDFLib.PDFDocument.create();
  doc.addPage([612, 792]).drawRectangle({ x: 20, y: 400, width: 200, height: 300 });
  const r = await montar([
    { nome: 'etiqueta-amazon-702-1111111-1111111.pdf', bytes: await doc.save() },
    await danfePdf('702-1111111-1111111'),
  ], { pdfjsLib, PDFLib, lerTexto: async () => { throw new Error('não devia chamar'); } });
  assert.equal(r.erros, 0);
  assert.equal(r.amazon, 1);
  assert.deepEqual(r.conferencia[0].produtos.map(p => p.sku), ['610022']);
});

async function pdfDeItens(itens) {
  const doc = await PDFLib.PDFDocument.create();
  const fonte = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const pagina = doc.addPage([595, 842]);
  for (const [x, y, str] of itens) pagina.drawText(str, { x, y, size: 5, font: fonte });
  return doc.save();
}

const etiquetaShopee = (dx, pedido, cliente) => [
  [dx + 8.7, 830.5, 'DESTINATÁRIO'], [dx + 14.3, 816.3, cliente], [dx + 14.3, 799.1, 'Rua Teste, 10'],
  [dx + 14.3, 763.2, 'CEP:'], [dx + 39.8, 763.2, '01000-000'], [dx + 14.3, 753.5, 'Pedido:'], [dx + 191.1, 753.5, 'R'], [dx + 51.1, 753.5, pedido],
  [dx + 14.3, 543.3, 'REMETENTE'], [dx + 14.3, 533.5, 'VIANA SHOPSTORE'], [dx + 14.3, 489.4, 'Envio previsto:'],
  [dx + 85.9, 478.2, 'DANFE SIMPLIFICADO - ETIQUETA'], [dx + 52.5, 470.7, 'NF:'], [dx + 65.2, 470.7, '26'],
  [dx + 75.4, 463.2, '35261236959020000131553910000000261517094909'], [dx + 140.1, 413.2, 'Corte aqui'],
];

const checklistShopee = (dx, pedido, linhas) => [
  [dx + 167.8, 395.2, 'Checklist de'], [dx + 167.8, 384.0, 'carregamento'],
  [dx + 18.1, 363.4, 'ID Pedido'], [dx + 59.5, 364.1, `${pedido} package 1`],
  [dx + 14.5, 342, '#'], [dx + 68.9, 342, 'Produto'], [dx + 122.8, 342, 'SKU'], [dx + 176.8, 342, 'Variação'], [dx + 230.7, 342, 'Quantidade'],
  ...linhas.flatMap(([n, nome, sku, variacao, qtd], k) => {
    const y = 336 - k * 20;
    return [
      [dx + 14.5, y, String(n)], [dx + 68.9, y, nome[0]], [dx + 68.9, y - 5.2, nome[1]],
      [dx + 122.8, y, sku[0]], [dx + 122.8, y - 5.2, sku[1]], ...(variacao ? [[dx + 176.8, y, variacao]] : []), [dx + 230.7, y, String(qtd)],
    ];
  }),
];

test('Shopee: duas etiquetas por folha A4, cada uma com o checklist como canhoto', async () => {
  const bytes = await pdfDeItens([
    ...etiquetaShopee(0, '261208AAAAAAA1', 'Cliente Um'),
    ...checklistShopee(0, '261208AAAAAAA1', [[1, ['Garrafa Térmica', 'Aladdin 1,8l'], ['termica-preta-', 'aladdin'], 'Preto', 1]]),
    ...etiquetaShopee(297.5, '261208BBBBBBB2', 'Cliente Dois'),
    ...checklistShopee(297.5, '261208BBBBBBB2', [
      [1, ['Kit 6 Taças', 'Martini Nadir'], ['7228', ''], '', 2],
      [2, ['Kit Kitekat', 'Sachê 24un'], ['kitekat-sache-', 'cordeiro-24un'], '', 1],
    ]),
  ]);
  const r = await montar([{ nome: 'shopee.pdf', bytes }], { pdfjsLib, PDFLib });
  assert.equal(r.erros, 0);
  assert.equal(r.total, 2);
  assert.equal(r.shopee, 2);
  assert.deepEqual(r.conferencia.map(c => [c.venda, c.cliente]), [['261208AAAAAAA1', 'Cliente Um'], ['261208BBBBBBB2', 'Cliente Dois']]);
  assert.deepEqual(r.conferencia[0].produtos.map(({ sku, linhas }) => ({ sku, linhas })), [{ sku: 'termica-preta-aladdin', linhas: ['1 un · Garrafa Térmica Aladdin 1,8l · Preto'] }]);
  assert.deepEqual(r.conferencia[1].produtos.map(p => p.linhas[0]), ['2 un · Kit 6 Taças Martini Nadir', '1 un · Kit Kitekat Sachê 24un']);
  const saida = await PDFLib.PDFDocument.load(r.pdf);
  assert.equal(saida.getPageCount(), 2);
});

const entregaDireta = (pedido, cliente, dx = 0) => [
  [dx + 86, 833, 'DANFE SIMPLIFICADO - ETIQUETA'], [dx + 50, 824, 'NF:'], [dx + 62, 824, '48'],
  [dx + 75, 784, '35261236959020000131553910000000481578969627'],
  [dx + 67, 771, 'DESTINATÁRIO'], [dx + 65, 761, cliente], [dx + 65, 746, 'Av Caio de A Prado, 26'],
  [dx + 65, 714, 'CEP:'], [dx + 86, 714, '08072-130'], [dx + 181, 714, 'Pedido:'], [dx + 212, 714, pedido],
  [dx + 86, 692, 'ENTREGA DIRETA'], [dx + 69, 671, 'Data de entrega:'], [dx + 163, 671, '15/12/2026'],
  [dx + 40, 505, 'BR2666705340555'], [dx + 9, 477, 'REMETENTE'], [dx + 9, 467, 'VIANA SHOPSTORE'], [dx + 9, 436, 'CEP:'], [dx + 28, 436, '08253130'],
  [dx + 140, 413, 'Corte aqui'],
  [dx + 168, 395, 'Checklist de'], [dx + 168, 384, 'carregamento'], [dx + 18, 363, 'ID Pedido'], [dx + 59, 364, `${pedido} package 1`],
  [dx + 15, 342, '#'], [dx + 69, 342, 'Produto'], [dx + 123, 342, 'SKU'], [dx + 177, 342, 'Variação'], [dx + 231, 342, 'Quantidade'],
  [dx + 15, 336, '1'], [dx + 69, 336, 'Garrafa Térmica De'], [dx + 69, 331, 'Mesa Rattan 1 Litro'], [dx + 123, 336, 'garrafa-aladdin-rattan-'], [dx + 123, 331, '1l'], [dx + 231, 336, '2'],
];

test('Shopee entrega direta: uma etiqueta A4 com o DANFE no topo e o checklist como canhoto', async () => {
  const r = await montar([{ nome: 'oiab.pdf', bytes: await pdfDeItens(entregaDireta('26121516DWYVM5', 'Marta Rejane')) }], { pdfjsLib, PDFLib });
  assert.equal(r.erros, 0);
  assert.equal(r.shopee, 1);
  assert.deepEqual(r.conferencia.map(c => [c.venda, c.cliente]), [['26121516DWYVM5', 'Marta Rejane']]);
  assert.deepEqual(r.conferencia[0].produtos.map(({ sku, linhas }) => ({ sku, linhas })), [{ sku: 'garrafa-aladdin-rattan-1l', linhas: ['2 un · Garrafa Térmica De Mesa Rattan 1 Litro'] }]);
  const textos = (await textoDaSaida(r.pdf, 1)).map(i => i.str);
  for (const t of ['35261236959020000131553910000000481578969627', 'ENTREGA DIRETA', 'VIANA SHOPSTORE', '08253130']) assert.ok(textos.includes(t), `falta ${t}`);
  for (const t of ['Checklist de', 'Corte aqui']) assert.ok(!textos.includes(t), `sobrou ${t}`);
});

test('Shopee entrega direta: duas etiquetas na mesma folha e uma em outra folha', async () => {
  const folha1 = await pdfDeItens([...entregaDireta('261215AAAAAAA1', 'Cliente Um'), ...entregaDireta('261215BBBBBBB2', 'Cliente Dois', 297.5)]);
  const folha2 = await pdfDeItens(entregaDireta('261215CCCCCCC3', 'Cliente Tres'));
  const r = await montar([{ nome: 'a.pdf', bytes: folha1 }, { nome: 'b.pdf', bytes: folha2 }], { pdfjsLib, PDFLib });
  assert.equal(r.erros, 0);
  assert.equal(r.shopee, 3);
  assert.deepEqual(r.conferencia.map(c => [c.venda, c.cliente]), [['261215AAAAAAA1', 'Cliente Um'], ['261215BBBBBBB2', 'Cliente Dois'], ['261215CCCCCCC3', 'Cliente Tres']]);
  for (const pg of [1, 2, 3]) {
    const textos = (await textoDaSaida(r.pdf, pg)).map(i => i.str);
    assert.equal(textos.filter(t => t === 'ENTREGA DIRETA').length, 1, `folha ${pg}`);
    assert.equal(textos.filter(t => t.startsWith('Garrafa Térmica')).length, 1, `canhoto da folha ${pg}`);
  }
});

test('Shopee: etiqueta sem o checklist sai, mas é erro', async () => {
  const bytes = await pdfDeItens(etiquetaShopee(0, '261208AAAAAAA1', 'Cliente Um'));
  const r = await montar([{ nome: 'shopee.pdf', bytes }], { pdfjsLib, PDFLib });
  assert.equal(r.total, 1);
  assert.equal(r.erros, 1);
  assert.ok(r.avisos.some(a => a.includes('Shopee 261208AAAAAAA1')));
});

async function textoDaSaida(pdf, pagina) {
  const doc = await pdfjsLib.getDocument({ data: pdf.slice() }).promise;
  const p = await doc.getPage(pagina);
  return (await p.getTextContent()).items.filter(i => i.str.trim()).map(i => ({ str: i.str, y: i.transform[5], tam: Math.hypot(i.transform[0], i.transform[1]) }));
}

const umaShopee = async () => montar([{ nome: 'shopee.pdf', bytes: await pdfDeItens([
  ...etiquetaShopee(0, '261208AAAAAAA1', 'Cliente Um'),
  ...checklistShopee(0, '261208AAAAAAA1', [[1, ['Garrafa Térmica', 'Aladdin 1,8l'], ['termica-preta-', 'aladdin'], 'Preto', 1]]),
]) }], { pdfjsLib, PDFLib });

test('Shopee: o canhoto sai em letra que dá para ler na impressora', async () => {
  const itens = await textoDaSaida((await umaShopee()).pdf, 1);
  const produto = itens.find(i => i.str.includes('Garrafa Térmica'));
  assert.ok(produto, 'o nome do produto está no canhoto');
  assert.ok(produto.tam >= 8, `letra do produto com ${produto.tam.toFixed(1)} pt`);
  assert.ok(itens.some(i => i.str.includes('termica-preta-aladdin')), 'o SKU está no canhoto');
});

test('Shopee: a etiqueta desce até perto do pé da folha', async () => {
  const itens = await textoDaSaida((await umaShopee()).pdf, 1);
  const chave = itens.find(i => i.str === '35261236959020000131553910000000261517094909');
  assert.ok(chave.y < 45, `chave a ${chave.y.toFixed(1)} pt do pé`);
});

test('Shopee: a folha começa direto no produto, sem a linha "Shopee · Pedido"', async () => {
  const itens = await textoDaSaida((await umaShopee()).pdf, 1);
  assert.ok(!itens.some(i => i.str.startsWith('Shopee · Pedido')));
  const alto = Math.max(...itens.map(i => i.y));
  const topo = itens.filter(i => Math.abs(i.y - alto) < 1).map(i => i.str).join(' ');
  assert.ok(topo.includes('Garrafa Térmica'), `no topo: ${topo}`);
});

test('Shopee: sem a linha de corte entre o canhoto e a etiqueta', async () => {
  const doc = await pdfjsLib.getDocument({ data: (await umaShopee()).pdf.slice() }).promise;
  const ops = await (await doc.getPage(1)).getOperatorList();
  const tracejados = ops.fnArray.map((f, k) => f === pdfjsLib.OPS.setDash && ops.argsArray[k][0].length).filter(Boolean);
  assert.equal(tracejados.length, 0);
});

test('etiqueta 10x15 do PNG do Seller Central sai inteira, sem o corte da página Carta', async () => {
  const doc = await PDFLib.PDFDocument.create();
  doc.addPage([288, 432]).drawRectangle({ x: 10, y: 10, width: 268, height: 412 });
  const r = await montar([
    { nome: 'etiqueta-amazon-702-1111111-1111111.pdf', bytes: await doc.save() },
    await danfePdf('702-1111111-1111111'),
  ], { pdfjsLib, PDFLib });
  assert.equal(r.erros, 0);
  assert.deepEqual(r.avisos, []);
  const saida = await PDFLib.PDFDocument.load(r.pdf);
  const caixas = saida.context.enumerateIndirectObjects()
    .map(([, o]) => o.dict && o.dict.get(PDFLib.PDFName.of('BBox')))
    .filter(Boolean).map(b => b.asArray().map(n => n.asNumber()));
  assert.ok(caixas.some(b => b.join(',') === '0,0,288,432'), JSON.stringify(caixas));
});

const { ordenar } = new Function(nucleo + '\nreturn { ordenar };')();
const pedido = (venda, ...produtos) => ({ venda, produtos: produtos.map(([sku, qtd]) => ({ sku, qtd })) });

test('ordem por SKU: o menor SKU do pedido decide, e o pedido sem SKU vai para o fim', () => {
  const lista = [pedido('a', ['copo-190', 1]), pedido('b'), pedido('c', ['taca-7228', 1], ['baygon', 1]), pedido('d', ['Copo-2', 1]), pedido('e', ['copo-10', 1])];
  assert.deepEqual(ordenar(lista, p => p.produtos, 'sku').map(p => p.venda), ['c', 'd', 'e', 'a', 'b']);
});

test('ordem vários primeiro: 2 SKUs ou 2 un na frente, 1 SKU com 1 un no fim, sem mudar a ordem de cada grupo', () => {
  const lista = [pedido('a', ['x', 1]), pedido('b', ['y', 2]), pedido('c', ['z', 1]), pedido('d', ['x', 1], ['y', 1]), pedido('e'), pedido('f', ['w', '3'])];
  assert.deepEqual(ordenar(lista, p => p.produtos, 'varios').map(p => p.venda), ['b', 'd', 'f', 'a', 'c', 'e']);
});

test('sem ordem: a lista sai como veio', () => {
  const lista = [pedido('b', ['y', 1]), pedido('a', ['x', 2])];
  assert.deepEqual(ordenar(lista, p => p.produtos, '').map(p => p.venda), ['b', 'a']);
});

test('Shopee em ordem de SKU: a conferência e as folhas seguem a ordem nova', async () => {
  const folha = (pedido, sku, qtd, dx) => [
    ...etiquetaShopee(dx, pedido, `Cliente ${pedido}`),
    ...checklistShopee(dx, pedido, [[1, ['Produto', sku], [sku, ''], '', qtd]]),
  ];
  const bytes = await pdfDeItens([...folha('261208ZZZZZZZ1', 'zeta', 1, 0), ...folha('261208AAAAAAA2', 'alfa', 1, 297.5)]);
  const r = await montar([{ nome: 'shopee.pdf', bytes }], { pdfjsLib, PDFLib, ordem: 'sku' });
  assert.deepEqual(r.conferencia.map(c => [c.numero, c.venda]), [[1, '261208AAAAAAA2'], [2, '261208ZZZZZZZ1']]);
  assert.ok((await textoDaSaida(r.pdf, 1)).some(i => i.str.includes('alfa')));
  const v = await montar([{ nome: 'shopee.pdf', bytes: await pdfDeItens([...folha('261208ZZZZZZZ1', 'zeta', 1, 0), ...folha('261208AAAAAAA2', 'alfa', 2, 297.5)]) }], { pdfjsLib, PDFLib, ordem: 'varios' });
  assert.deepEqual(v.conferencia.map(c => c.venda), ['261208AAAAAAA2', '261208ZZZZZZZ1']);
});

test('Amazon guarda a quantidade de cada produto', () => {
  const d = lerDanfe(danfeAmazon('702-1234567-7654321', ' SKU 610022, KIT-TACAS-6', itemCopos + '\n' + itemTacas));
  assert.deepEqual(produtosDaDanfe(d).map(p => [p.sku, p.qtd]), [['610022', 1], ['KIT-TACAS-6', 2]]);
});
