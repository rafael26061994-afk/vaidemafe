/*
 * Service worker do Radar Criativo Mafê (só atua quando hospedado com HTTPS).
 *
 * Objetivo: o painel abrir offline e rápido no celular, sem nunca servir uma
 * versão velha quando há internet.
 * - Navegação (index.html): rede primeiro; sem rede, usa a cópia guardada.
 * - Arquivos estáticos do próprio site: cópia guardada + atualização em segundo plano.
 * - Nunca guarda respostas de API nem requisições que não sejam GET.
 * - Os dados da usuária ficam no localStorage/IndexedDB e não passam por aqui.
 *
 * Ao publicar uma versão nova do painel, aumente a versão do cache abaixo.
 */
'use strict';

const CACHE = 'radar-mafe-v8.4.0-1';
const ESSENCIAIS = ['./index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ESSENCIAIS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(nomes => Promise.all(
        nomes.filter(nome => nome !== CACHE).map(nome => caches.delete(nome))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;      // nada de terceiros
  if (url.pathname.includes('/api/')) return;            // APIs nunca em cache

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(resp => {
          const copia = resp.clone();
          caches.open(CACHE).then(cache => cache.put('./index.html', copia));
          return resp;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(guardado => {
      const rede = fetch(req)
        .then(resp => {
          if (resp && resp.ok) {
            const copia = resp.clone();
            caches.open(CACHE).then(cache => cache.put(req, copia));
          }
          return resp;
        })
        .catch(() => guardado);
      return guardado || rede;
    })
  );
});
