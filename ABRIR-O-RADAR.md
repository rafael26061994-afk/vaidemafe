# Abrir e atualizar o Radar Criativo Mafê v8.3.1

## Abrir no computador

1. Extraia o ZIP inteiro para uma pasta.
2. Abra `index.html` no Chrome ou Edge.
3. Os dados ficam neste aparelho/navegador. O uso diário não exige conta nem internet.

## Abrir no celular

No Android, extraia o pacote e abra `index.html` em um navegador compatível. No iPhone/iPad, o comportamento de arquivos locais depende das limitações do Safari/iOS; para uso mais consistente, publique os arquivos pelo GitHub Pages e abra o endereço no Safari. O teste em aparelho físico ainda é necessário antes de considerar o iPhone homologado.

## Publicar ou atualizar pelo GitHub Pages

1. Faça backup no Radar antes de atualizar.
2. No repositório usado pelo site, substitua os arquivos do pacote mantendo seus nomes e caminhos.
3. Publique o conteúdo da pasta raiz pelo GitHub Pages. Preserve os nomes e a estrutura do ZIP. Não renomeie `index.html`, `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png` ou `videos.json`.
4. Abra o endereço publicado e atualize a página. O identificador do cache offline mudou para esta revisão; na primeira abertura com internet, o navegador busca a versão atualizada.
5. Confira Hoje, Produtos e Vídeos. Depois, faça um novo backup.

## Importante

- Não apague os dados do navegador durante a atualização. O ZIP não substitui nem apaga os dados locais.
- Guarde os backups fora do aparelho. A restauração deve ser conferida antes de aplicar.
- O Radar não cria conta, não sincroniza aparelhos e não envia dados automaticamente.
- O botão `npm run build` é para manutenção do código; abrir o Radar não exige Node.js nem instalação.
