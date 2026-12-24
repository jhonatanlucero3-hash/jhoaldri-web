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
