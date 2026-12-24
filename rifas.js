// ---------- Sección Rifas: conectada al backend real (Render + MongoDB + Cloudinary) ----------
var RIFAS_API = 'https://rifas-backend-8313.onrender.com/api';

var rifaEstado = {
  rifa: null,          // detalle de la rifa abierta en el modal
  numerosElegidos: [],
  participantId: null
};

function escaparHTMLRifa(texto) {
  var div = document.createElement('div');
  div.textContent = texto == null ? '' : String(texto);
  return div.innerHTML;
}

function formatearFecha(iso) {
  try {
    var f = new Date(iso);
    return f.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch (e) {
    return '';
  }
}

// ---------- 1. Cargar el catálogo de rifas activas ----------
async function cargarRifas() {
  var cont = document.getElementById('rifas-lista');
  if (!cont) return;

  try {
    var res = await fetch(RIFAS_API + '/raffles');
    if (!res.ok) throw new Error('No se pudo cargar');
    var rifas = await res.json();

    if (!rifas.length) {
      cont.innerHTML = '<p class="rifas-aviso">Todavía no hay rifas activas. ¡Vuelve pronto!</p>';
      return;
    }

    cont.innerHTML = rifas.map(function (r) {
      var sinCupo = r.numbersAvailable <= 0 || r.status !== 'activa';
      var foto = r.imageUrl
        ? '<img src="' + r.imageUrl + '" alt="' + escaparHTMLRifa(r.title) + '" loading="lazy">'
        : '🎁';
      return (
        '<div class="rifa-card">' +
          '<div class="rifa-card-foto">' + foto + '</div>' +
          '<div class="rifa-card-body">' +
            '<h3>' + escaparHTMLRifa(r.title) + '</h3>' +
            '<p class="rifa-card-desc">' + escaparHTMLRifa(r.description || '') + '</p>' +
            '<div class="rifa-card-meta">' +
              '<span>S/ ' + r.pricePerNumber + '<small>por número</small></span>' +
              '<span>' + r.numbersAvailable + ' / ' + r.totalNumbers + '<small>disponibles</small></span>' +
              '<span>' + formatearFecha(r.drawDate) + '<small>sorteo</small></span>' +
            '</div>' +
            '<button class="rifa-btn-participar" type="button" data-rifa-id="' + r.id + '"' +
              (sinCupo ? ' disabled' : '') + '>' +
              (sinCupo ? 'Sin cupo' : 'Participar') +
            '</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    cont.querySelectorAll('.rifa-btn-participar:not([disabled])').forEach(function (btn) {
      btn.addEventListener('click', function () {
        abrirRifa(btn.getAttribute('data-rifa-id'));
      });
    });
  } catch (e) {
    cont.innerHTML = '<p class="rifas-aviso">No se pudieron cargar las rifas en este momento. Intenta de nuevo más tarde.</p>';
  }
}

// ---------- 2. Abrir el modal con el detalle + grilla de números ----------
async function abrirRifa(raffleId) {
  var modal = document.getElementById('rifa-modal');
  var contenido = document.getElementById('rifa-modal-contenido');
  if (!modal || !contenido) return;

  contenido.innerHTML = '<p>Cargando rifa...</p>';
  modal.hidden = false;

  try {
    var res = await fetch(RIFAS_API + '/raffles/' + raffleId);
    var r = await res.json();
    if (!res.ok) throw new Error(r.error || 'Rifa no encontrada');

    rifaEstado.rifa = r;
    rifaEstado.numerosElegidos = [];
    rifaEstado.participantId = null;

    pintarPasoNumeros();
  } catch (e) {
    contenido.innerHTML = '<p class="rifa-error">No se pudo abrir esta rifa. Ciérrala e intenta de nuevo.</p>';
  }
}

function cerrarRifaModal() {
  var modal = document.getElementById('rifa-modal');
  if (modal) modal.hidden = true;
}

// ---------- Paso 1: elegir números ----------
function pintarPasoNumeros() {
  var contenido = document.getElementById('rifa-modal-contenido');
  var r = rifaEstado.rifa;
  var ocupados = new Set(r.takenNumbers || []);

  var numerosHTML = '';
  for (var n = 1; n <= r.totalNumbers; n++) {
    var ocupado = ocupados.has(n);
    var elegido = rifaEstado.numerosElegidos.indexOf(n) !== -1;
    numerosHTML +=
      '<div class="rifa-numero' + (ocupado ? ' ocupado' : '') + (elegido ? ' elegido' : '') +
      '" data-numero="' + n + '">' + n + '</div>';
  }

  contenido.innerHTML =
    '<h3>' + escaparHTMLRifa(r.title) + '</h3>' +
    '<p>Elige uno o varios números disponibles. S/ ' + r.pricePerNumber + ' cada uno.</p>' +
    '<div class="rifa-numeros-grid" id="rifa-numeros-grid">' + numerosHTML + '</div>' +
    '<div class="rifa-resumen" id="rifa-resumen">Elige al menos un número para continuar</div>' +
    '<button class="rifa-btn-participar" type="button" id="rifa-btn-siguiente" disabled>Siguiente →</button>';

  contenido.querySelectorAll('.rifa-numero:not(.ocupado)').forEach(function (el) {
    el.addEventListener('click', function () {
      var n = parseInt(el.getAttribute('data-numero'), 10);
      var idx = rifaEstado.numerosElegidos.indexOf(n);
      if (idx === -1) {
        rifaEstado.numerosElegidos.push(n);
        el.classList.add('elegido');
      } else {
        rifaEstado.numerosElegidos.splice(idx, 1);
        el.classList.remove('elegido');
      }
      actualizarResumenNumeros();
    });
  });

  document.getElementById('rifa-btn-siguiente').addEventListener('click', pintarPasoDatos);
}

function actualizarResumenNumeros() {
  var r = rifaEstado.rifa;
  var resumen = document.getElementById('rifa-resumen');
  var btn = document.getElementById('rifa-btn-siguiente');
  var cant = rifaEstado.numerosElegidos.length;

  if (cant === 0) {
    resumen.textContent = 'Elige al menos un número para continuar';
    btn.disabled = true;
  } else {
    var total = cant * r.pricePerNumber;
    resumen.textContent =
      cant + (cant === 1 ? ' número elegido' : ' números elegidos') +
      ' (' + rifaEstado.numerosElegidos.slice().sort(function (a, b) { return a - b; }).join(', ') +
      ') — Total: S/ ' + total;
    btn.disabled = false;
  }
}

// ---------- Paso 2: datos del participante ----------
function pintarPasoDatos() {
  var contenido = document.getElementById('rifa-modal-contenido');
  var r = rifaEstado.rifa;
  var cant = rifaEstado.numerosElegidos.length;
  var total = cant * r.pricePerNumber;

  contenido.innerHTML =
    '<h3>Tus datos</h3>' +
    '<div class="rifa-resumen">Números: ' +
      rifaEstado.numerosElegidos.slice().sort(function (a, b) { return a - b; }).join(', ') +
      ' — Total: S/ ' + total + '</div>' +
    '<form class="rifa-form" id="rifa-form-datos">' +
      '<label>Nombres</label><input type="text" name="firstName" required>' +
      '<label>Apellidos</label><input type="text" name="lastName" required>' +
      '<label>DNI</label><input type="text" name="dni" required maxlength="15">' +
      '<label>WhatsApp</label><input type="tel" name="phone" required placeholder="9XXXXXXXX">' +
      '<label>Correo (opcional)</label><input type="email" name="email">' +
      '<label class="consentimiento">' +
        '<input type="checkbox" name="consentAccepted" required>' +
        '<span>Acepto que mis datos se usen solo para esta rifa, según la Ley N.° 29733 de Protección de Datos Personales del Perú. Puedo pedir que los eliminen escribiendo al correo de contacto.</span>' +
      '</label>' +
      '<div id="rifa-form-error"></div>' +
      '<button class="rifa-btn-participar" type="submit">Reservar mis números</button>' +
    '</form>' +
    '<button class="rifa-btn-participar" type="button" id="rifa-btn-atras" style="background:transparent;color:var(--navy);margin-top:10px;">← Volver a elegir números</button>';

  document.getElementById('rifa-btn-atras').addEventListener('click', pintarPasoNumeros);
  document.getElementById('rifa-form-datos').addEventListener('submit', enviarRegistro);
}

async function enviarRegistro(e) {
  e.preventDefault();
  var form = e.target;
  var btn = form.querySelector('button[type="submit"]');
  var errorBox = document.getElementById('rifa-form-error');
  errorBox.innerHTML = '';
  btn.disabled = true;
  btn.textContent = 'Enviando...';

  var datos = {
    raffleId: rifaEstado.rifa.id,
    firstName: form.firstName.value.trim(),
    lastName: form.lastName.value.trim(),
    dni: form.dni.value.trim(),
    phone: form.phone.value.trim(),
    email: form.email.value.trim(),
    numbers: rifaEstado.numerosElegidos,
    consentAccepted: form.consentAccepted.checked
  };

  try {
    var res = await fetch(RIFAS_API + '/participants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    var data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudo completar el registro');

    rifaEstado.participantId = data.participantId;
    pintarPasoComprobante(data);
  } catch (err) {
    errorBox.innerHTML = '<div class="rifa-error">' + escaparHTMLRifa(err.message) + '</div>';
    btn.disabled = false;
    btn.textContent = 'Reservar mis números';
  }
}

// ---------- Paso 3: subir comprobante de pago ----------
function pintarPasoComprobante(data) {
  var contenido = document.getElementById('rifa-modal-contenido');

  contenido.innerHTML =
    '<h3>¡Ya casi! Falta tu pago</h3>' +
    '<p>Tu código de orden:</p>' +
    '<div class="rifa-codigo">' + escaparHTMLRifa(data.orderCode) + '</div>' +
    '<p>Total a pagar: <strong>S/ ' + data.totalAmount + '</strong> por Yape o Plin. ' +
      'Escríbenos a <a href="mailto:jhonatanlucero3@gmail.com">jhonatanlucero3@gmail.com</a> para coordinar el número de pago.</p>' +
    '<p>Cuando hayas pagado, sube aquí la captura de tu comprobante:</p>' +
    '<form class="rifa-form" id="rifa-form-comprobante">' +
      '<input type="file" name="proof" accept="image/*" required>' +
      '<div id="rifa-comprobante-error"></div>' +
      '<button class="rifa-btn-participar" type="submit">Subir comprobante</button>' +
    '</form>';

  document.getElementById('rifa-form-comprobante').addEventListener('submit', subirComprobante);
}

async function subirComprobante(e) {
  e.preventDefault();
  var form = e.target;
  var btn = form.querySelector('button[type="submit"]');
  var errorBox = document.getElementById('rifa-comprobante-error');
  errorBox.innerHTML = '';

  var archivo = form.proof.files[0];
  if (!archivo) return;

  btn.disabled = true;
  btn.textContent = 'Subiendo...';

  var formData = new FormData();
  formData.append('proof', archivo);

  try {
    var res = await fetch(RIFAS_API + '/participants/' + rifaEstado.participantId + '/payment-proof', {
      method: 'POST',
      body: formData
    });
    var data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudo subir el comprobante');

    pintarPasoFinal();
  } catch (err) {
    errorBox.innerHTML = '<div class="rifa-error">' + escaparHTMLRifa(err.message) + '</div>';
    btn.disabled = false;
    btn.textContent = 'Subir comprobante';
  }
}

// ---------- Paso 4: confirmación ----------
function pintarPasoFinal() {
  var contenido = document.getElementById('rifa-modal-contenido');
  contenido.innerHTML =
    '<h3>¡Listo! 🎉</h3>' +
    '<div class="rifa-ok">Recibimos tu comprobante. En cuanto lo revisemos, tus números quedarán confirmados.</div>' +
    '<p>Guarda tu código de orden para consultar el estado cuando quieras. Cualquier duda, escríbenos a ' +
      '<a href="mailto:jhonatanlucero3@gmail.com">jhonatanlucero3@gmail.com</a>.</p>' +
    '<button class="rifa-btn-participar" type="button" data-cerrar-modal>Cerrar</button>';

  cont_reasignarCerrar();
  cargarRifas();
}

// El botón "Cerrar" del paso final se crea después de que ya enlazamos los
// listeners globales, así que lo enganchamos aparte.
function cont_reasignarCerrar() {
  document.querySelectorAll('[data-cerrar-modal]').forEach(function (el) {
    el.addEventListener('click', cerrarRifaModal);
  });
}

// Listeners del modal (fondo y botón X), definidos una sola vez
document.querySelectorAll('[data-cerrar-modal]').forEach(function (el) {
  el.addEventListener('click', cerrarRifaModal);
});

cargarRifas();
