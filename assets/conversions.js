/* =====================================================================
   ВІДСТЕЖЕННЯ КЛІКІВ НА КОНТАКТИ
   · клік по номеру телефону → подія GA click_phone
     (саму конверсію Google Ads «Дзвінок» рахує тег у Google Tag Manager — тут її НЕ дублюємо)
   · клік по Telegram → подія GA click_telegram
   · клік по Instagram / Facebook / TikTok → події GA click_instagram, click_facebook, click_tiktok
   Події йдуть через gtag, тому поважають вибір у cookie-банері (Consent Mode v2).

===================================================================== */
(function () {
    function track(name, params) {
        if (typeof window.gtag !== 'function') return;
        params = params || {};
        params.transport_type = 'beacon';   // подія встигає піти, навіть якщо сторінка змінюється
        window.gtag('event', name, params);
    }

    document.addEventListener('click', function (e) {
        var link = e.target.closest ? e.target.closest('a[href]') : null;
        if (!link) return;
        var href = link.getAttribute('href') || '';
        var place = link.className || link.parentNode.className || '';

        if (href.indexOf('tel:') === 0) {
            track('click_phone', { link_location: place, page_path: location.pathname });
        } else if (href.indexOf('t.me/') !== -1) {
            track('click_telegram', { link_location: place, page_path: location.pathname });
        } else if (href.indexOf('instagram.com') !== -1) {
            track('click_instagram', { link_location: place, page_path: location.pathname });
        } else if (href.indexOf('facebook.com') !== -1) {
            track('click_facebook', { link_location: place, page_path: location.pathname });
        } else if (href.indexOf('tiktok.com') !== -1) {
            track('click_tiktok', { link_location: place, page_path: location.pathname });
        }
    }, true);
})();
