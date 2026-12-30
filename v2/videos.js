/* ВІДЕО УЧНІВ
   Вставте посилання з YouTube між лапками у рядку link. Підійде будь-яке:
   https://www.youtube.com/watch?v=...   https://youtu.be/...   https://www.youtube.com/shorts/...
   Щоб додати ще одне відео, скопіюйте цілий рядок { ... }, і поставте кому в кінці.

   inst:  guitar, vocal або piano. На сторінці напряму показуються лише його відео, на головній та онлайн усі.
   name:  ім'я учня.  song: що грає або співає.  Тексти можна дати трьома мовами:
          song: { uk: 'Щедрик', en: 'Carol of the Bells', ru: 'Щедрик' }

   Поки відео немає, на сторінці видно порожні місця. Коли на сторінці з'явиться перше відео, вони зникнуть самі.
   Щоб сховати весь блок, доки немає жодного відео, поставте false. */
window.GR_SHOW_EMPTY = true;

window.GR_VIDEOS = [
    { link: '', inst: 'guitar', name: '', song: '' },
    { link: '', inst: 'vocal',  name: '', song: '' },
    { link: '', inst: 'piano',  name: '', song: '' },
];
