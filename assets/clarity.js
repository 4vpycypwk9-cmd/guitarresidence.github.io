/* =====================================================================
   MICROSOFT CLARITY — передача згоди на cookies
   Сам тег Clarity (проєкт 100s0gcodci) стоїть у Google Tag Manager,
   тут його НЕ дублюємо. Цей файл лише повідомляє Clarity вибір із банера:
   без згоди на аналітику Clarity працює без cookies.
   Має стояти в <head> перед Google Tag Manager, без defer/async.
===================================================================== */
(function () {
    window.clarity = window.clarity || function () {
        (window.clarity.q = window.clarity.q || []).push(arguments);
    };

    function send(consent) {
        consent = consent || {};
        window.clarity('consentv2', {
            ad_Storage: consent.ad_storage === 'granted' ? 'granted' : 'denied',
            analytics_Storage: consent.analytics_storage === 'granted' ? 'granted' : 'denied'
        });
    }

    // Вибір, збережений раніше (якщо його немає — «заборонено»)
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('gr_consent') || 'null'); } catch (e) {}
    send(saved);

    // Вибір, зроблений щойно: банер повідомляє про нього через gtag('consent', 'update', …)
    var original = window.gtag;
    if (typeof original === 'function') {
        window.gtag = function (command, action, params) {
            var result = original.apply(this, arguments);
            if (command === 'consent' && action === 'update') {
                try { send(params); } catch (e) {}
            }
            return result;
        };
    }
})();
