/* Перемикач мов: зберігає якір (#prices тощо) при переході між версіями
   та закриває список кліком поза ним або клавішею Escape. */
(function () {
    var box = document.querySelector('.lang');
    if (!box) return;
    box.addEventListener('click', function (e) {
        var link = e.target.closest('a');
        if (link && location.hash) link.href = link.href.split('#')[0] + location.hash;
    });
    document.addEventListener('click', function (e) {
        if (!box.contains(e.target)) box.removeAttribute('open');
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && box.open) { box.removeAttribute('open'); box.querySelector('summary').focus(); }
    });
})();
