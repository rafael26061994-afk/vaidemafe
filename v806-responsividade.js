#!/usr/bin/env node
'use strict';
const fs=require('fs');const path=require('path');
const root=path.resolve(__dirname,'..','..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
let total=0,failed=0;function check(name,ok){total++;if(!ok)failed++;console.log((ok?'OK ':'FAIL ')+name)}
check('versão do app, pacote e cache são 8.0.6',pkg.version==='8.0.6'&&html.includes("const APP_VERSION='8.0.6'")&&sw.includes('radar-mafe-v8.0.6-1'));
check('observadores globais agrupam as atualizações',!html.includes("var observador=new MutationObserver(function(){preencherTudo()});")&&html.includes('setTimeout(function(){preencherAgendado=false;preencherTudo()},80)'));
check('observador de Vídeos campeões desconecta após montar',html.includes('if(enhance())observer.disconnect()'));
check('aviso de JavaScript e monitor de erros continuam presentes',html.includes('radar-runtime-watch')&&html.includes('radar-runtime-alert')&&html.includes('<noscript>'));
check('pacote orienta extração e abertura no navegador',fs.readFileSync(path.join(root,'ABRIR-O-RADAR.md'),'utf8').includes('Extrair Tudo'));
console.log((total-failed)+'/'+total+' verificações de responsividade v8.0.6 aprovadas.');process.exit(failed?1:0);
