#!/usr/bin/env node
'use strict';
const fs=require('fs');
const path=require('path');
const {execFileSync}=require('child_process');
const root=path.resolve(__dirname,'..','..');
let failures=0;
function stage(name,fn){try{fn();console.log('OK '+name)}catch(e){failures++;console.error('FAIL '+name+' — '+String(e.message||e).split('\n').slice(0,5).join('\n'))}}
function run(file,args=[]){execFileSync(process.execPath,[path.join(__dirname,file),...args],{stdio:'inherit'})}
stage('Fonte profissional sincronizada',()=>run('../build.js',['--check']));
stage('Sintaxe dos scripts embutidos',()=>{const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),blocks=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];let js=0,json=0;if(!blocks.length)throw Error('Nenhum script embutido.');blocks.forEach(([,attrs,code],i)=>{if(/\bsrc=/.test(attrs))throw Error('Script externo no bloco '+(i+1));const type=(attrs.match(/type=["']([^"']+)/)||[])[1]||'';if(type.includes('json')){JSON.parse(code);json++}else{new Function(code);js++}});console.log('   '+js+' JavaScript + '+json+' JSON válidos')});
stage('Espelho do catálogo de vídeos',()=>run('../verificar-videos.js'));
stage('Regressões e contratos operacionais v8.0.6',()=>{run('v803-regressoes.js');run('v803-profissional-plus.js')});
stage('Pesquisa e criação profissional de vídeo v8.0.6',()=>run('v804-video-profissional.js'));
stage('Responsividade e inicialização v8.0.6',()=>run('v806-responsividade.js'));
const noBrowser=process.argv.includes('--sem-navegador'),required=process.argv.includes('--exigir-navegador');
function browserReady(){try{const {chromium}=require('playwright-core');return fs.existsSync(chromium.executablePath())}catch(e){return false}}
if(!noBrowser&&(required||browserReady())){stage('Smoke de navegador (desktop, escuro e celular)',()=>run('smoke.js'));stage('Fluxos operacionais (fornecedores e pauta)',()=>run('v803-fluxos-operacionais.js'));stage('Interface guiada de vídeos (390×844)',()=>run('v803-ui-guiada.js'))}
else if(noBrowser)console.log('Smoke e fluxos de navegador pulados (--sem-navegador).');
else if(!required)console.log('Smoke e fluxos de navegador pulados: Playwright/Chromium ausentes. Instale-os ou use --exigir-navegador no CI.');
console.log(failures?'\n'+failures+' etapa(s) falharam.':'\nEtapas disponíveis aprovadas.');
process.exit(failures?1:0);
