# Simplificador de etiqueta

Junta a etiqueta do Mercado Livre e a DANFE numa folha 10x15 só.
Nas bordas vai o aviso de produto frágil.

A etiqueta do Flex não tem nota. Ela sai em 10x15, compacta, com o nome do cliente embaixo.
Nas bordas e no topo vai o aviso de produto frágil.
O nome vem da lista de separação, então baixe a etiqueta do Flex com ela.

Na Amazon, solte a etiqueta e a DANFE do pedido juntas. Sai uma folha 10x15 com a etiqueta,
a DANFE embaixo e o aviso de frágil nas bordas. O nome do arquivo da etiqueta precisa ter o
número do pedido, por exemplo `etiqueta-amazon-701-2347273-7877803.pdf`.

Na Amazon também vale o lote do Seller Central (várias etiquetas num PDF só, em A4). A página
lê o "Order ID" de cada etiqueta com OCR. O pedido lido precisa ter a DANFE no mesmo lote: se não
tiver, nada sai para aquela etiqueta. O OCR baixa o `tesseract.js` da internet só quando aparece
um lote. A imagem não sai do computador.

No topo da etiqueta da Amazon vai o canhoto: quantidade, produto e SKU, tirados da DANFE. O SKU
vem das Observações da nota, no formato `Pedido Amazon <pedido> SKU <sku1>, <sku2>`, um SKU por
produto e na ordem dos produtos. Sem isso, o canhoto sai sem o SKU.

No TikTok, baixe as etiquetas com a lista do pedido (Packing List). Sai uma folha 10x15 por
pedido: os produtos no topo, como um canhoto, a etiqueta J&T embaixo e o aviso de frágil nas bordas.
A etiqueta e a lista se ligam pelo número do pedido.

Na Shopee, baixe as etiquetas em A4 com o checklist de carregamento. Cada folha traz até duas
etiquetas. Sai uma folha 10x15 por pedido: o checklist no topo, como um canhoto, a etiqueta
embaixo e o aviso de frágil nas bordas. O DANFE simplificado já vem dentro da etiqueta.

Na entrega direta da Shopee, a folha A4 traz uma etiqueta só, com o DANFE no topo. O resultado é o mesmo:
o checklist no topo, como um canhoto, e a etiqueta embaixo.

Use em https://guirlviana.github.io/simplificador-etiqueta/

Antes de soltar o PDF, escolha a ordem das etiquetas:

| Ordem | O que faz |
|---|---|
| Como veio | A ordem do PDF |
| Por SKU | Pelo menor SKU do pedido. O pedido sem SKU vai para o fim |
| Pedidos com vários itens primeiro | Pedido com 2 SKUs ou mais, ou com 2 unidades ou mais, vai na frente. Pedido com 1 SKU e 1 unidade vai para o fim |

A página guarda a escolha. Trocar a ordem refaz o último PDF. Cada canal (ML, Amazon, TikTok, Shopee) é ordenado no seu próprio bloco.

1. No Mercado Livre, baixe as etiquetas no formato 10x15, com a DANFE.
2. Solte o PDF na página.
3. Clique em "Abrir para imprimir".

O PDF fica no seu computador. A página não envia nada para nenhum servidor.

## Pela linha de comando

```
npm install
node simplificar.mjs [--separar <pasta>] [--ordem sku|varios] <saida.pdf> <entrada.pdf>...
```

Com `--separar`, sai também um PDF por venda na pasta: `<pasta>/<venda>.pdf`.

Usa o mesmo código da página. Sai com erro (código 1) se faltar uma DANFE ou uma etiqueta.
