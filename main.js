// Scroll suave al hacer clic en los links del menú
document.querySelectorAll('.nav-links a[data-scroll]').forEach(function (link) {
    link.addEventListener('click', function (e) {
          e.preventDefault();
          var targetId = link.getAttribute('data-scroll');
          var target = document.getElementById(targetId);
          if (target) {
                  target.scrollIntoView({ behavior: 'smooth' });
          }
    });
});

// ---------- Últimos videos de YouTube (automático, solo videos largos) ----------
// Clave de API restringida al dominio de esta web (no sirve en ningún otro sitio).
var YT_API_KEY = 'AIzaSyBHWJcq_0pgEpDk0gcL4xJrL4zuVbf21s4';
var YT_HANDLE = '@JHOALDRI';
var CANTIDAD_ULTIMOS = 3;
var DURACION_MINIMA_SEGUNDOS = 180; // menos de esto se considera Short y se descarta
var REVISAR_HASTA = 15; // cuántos videos recientes revisamos buscando los largos

function escaparHTML(texto) {
    var div = document.createElement('div');
    div.textContent = texto;
    return div.innerHTML;
}

// Convierte una duración ISO 8601 de YouTube (ej. "PT8M36S") a segundos
function duracionASegundos(iso) {
    var m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '');
    if (!m) return 0;
    var h = parseInt(m[1] || '0', 10);
    var min = parseInt(m[2] || '0', 10);
    var s = parseInt(m[3] || '0', 10);
    return h * 3600 + min * 60 + s;
}

async function cargarUltimosVideos() {
    var cont = document.getElementById('ultimos-videos');
    if (!cont) return;

    try {
          // 1. Encontrar la lista de "subidos" del canal a partir del handle
          var resCanal = await fetch(
                  'https://www.googleapis.com/youtube/v3/channels?part=contentDetails&forHandle=' +
                  encodeURIComponent(YT_HANDLE) + '&key=' + YT_API_KEY
                );
          var dataCanal = await resCanal.json();
          var uploadsId = dataCanal.items &&
                  dataCanal.items[0] &&
                  dataCanal.items[0].contentDetails &&
                  dataCanal.items[0].contentDetails.relatedPlaylists &&
                  dataCanal.items[0].contentDetails.relatedPlaylists.uploads;

          if (!uploadsId) {
                  cont.innerHTML = '';
                  return;
          }

          // 2. Traer un lote de los videos más recientes (incluye Shorts, los filtramos después)
          var resVideos = await fetch(
                  'https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=' +
                  REVISAR_HASTA + '&playlistId=' + uploadsId + '&key=' + YT_API_KEY
                );
          var dataVideos = await resVideos.json();
          var candidatos = (dataVideos.items || []).map(function (it) {
                  var sn = it.snippet;
                  // Misma miniatura de alta calidad que usan las tarjetas de "Videos destacados"
                  var thumb = 'https://img.youtube.com/vi/' + sn.resourceId.videoId + '/hqdefault.jpg';
                  return {
                            id: sn.resourceId.videoId,
                            title: sn.title,
                            thumb: thumb,
                            publishedAt: sn.publishedAt
                  };
          });

          if (!candidatos.length) {
                  cont.innerHTML = '';
                  return;
          }

          // 3. Consultar la duración real de esos videos para descartar los Shorts
          var resDuraciones = await fetch(
                  'https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=' +
                  candidatos.map(function (c) { return c.id; }).join(',') + '&key=' + YT_API_KEY
                );
          var dataDuraciones = await resDuraciones.json();
          var duraciones = {};
          (dataDuraciones.items || []).forEach(function (it) {
                  duraciones[it.id] = duracionASegundos(it.contentDetails && it.contentDetails.duration);
          });

          var items = candidatos.filter(function (c) {
                  return (duraciones[c.id] || 0) >= DURACION_MINIMA_SEGUNDOS;
          });

          // Por si la lista no viene ordenada, nos aseguramos de que el más nuevo quede primero
          items.sort(function (a, b) { return new Date(b.publishedAt) - new Date(a.publishedAt); });
          items = items.slice(0, CANTIDAD_ULTIMOS);

          if (!items.length) {
                  cont.innerHTML = '';
                  return;
          }

          cont.innerHTML = items.map(function (v, i) {
                  var badge = i === 0 ? '<div class="badge-nuevo">🔴 ÚLTIMO VIDEO</div>' : '';
                  return (
                            '<a class="video-card" href="https://youtu.be/' + v.id + '" target="_blank" rel="noopener">' +
                              '<div class="video-thumb">' + badge +
                                '<img src="' + v.thumb + '" alt="" loading="lazy">' +
                              '</div>' +
                              '<div class="vc-body"><h3>' + escaparHTML(v.title) + '</h3></div>' +
                            '</a>'
                          );
          }).join('');
    } catch (e) {
          // Si algo falla (sin internet, clave caducada, etc.) simplemente no mostramos nada,
          // para no romper el resto de la página.
          cont.innerHTML = '';
    }
}

cargarUltimosVideos();
