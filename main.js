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

// ---------- Últimos videos de YouTube (automático) ----------
// Clave de API restringida al dominio de esta web (no sirve en ningún otro sitio).
var YT_API_KEY = 'AIzaSyBHWJcq_0pgEpDk0gcL4xJrL4zuVbf21s4';
var YT_HANDLE = '@JHOALDRI';
var CANTIDAD_ULTIMOS = 3;

function escaparHTML(texto) {
  var div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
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

    // 2. Traer los videos más recientes de esa lista
    var resVideos = await fetch(
      'https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=' +
      CANTIDAD_ULTIMOS + '&playlistId=' + uploadsId + '&key=' + YT_API_KEY
    );
    var dataVideos = await resVideos.json();
    var items = (dataVideos.items || []).map(function (it) {
      var sn = it.snippet;
      var thumb = (sn.thumbnails && sn.thumbnails.medium && sn.thumbnails.medium.url) ||
        ('https://img.youtube.com/vi/' + sn.resourceId.videoId + '/hqdefault.jpg');
      return {
        id: sn.resourceId.videoId,
        title: sn.title,
        thumb: thumb,
        publishedAt: sn.publishedAt
      };
    });

    // Por si la lista no viene ordenada, nos aseguramos de que el más nuevo quede primero
    items.sort(function (a, b) { return new Date(b.publishedAt) - new Date(a.publishedAt); });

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
