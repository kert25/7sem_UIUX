/* Проверки поиска, фильтров и инфографики каталога (ЛР8, задания 3–5).
   Запуск: cdp.js run --file ЛР7/catalog.html --eval-file ЛР8/tests/catalog.js
   Возвращает JSON-массив проверок. Часть проверок выставляет запрос сам,
   поэтому скрипт можно запускать на «чистой» странице каталога. */
(function () {
  "use strict";

  const results = [];
  function add(id, title, expected, actual, ok) {
    results.push({ id: id, title: title, expected: expected, actual: actual, status: ok ? "PASS" : "FAIL" });
  }

  const list = document.querySelector("[data-products]");
  const input = document.querySelector("[data-search] input");
  const cards = Array.prototype.slice.call(list.querySelectorAll(".card"));
  const empty = document.querySelector("[data-empty]");
  const count = document.querySelector("[data-count]");
  const sort = document.querySelector("[data-sort]");

  function visible() {
    return cards.filter(function (card) { return !card.hidden; });
  }
  /* Поиск вызывается напрямую через window.Fleur.setSearch: обработчик поля
     применяет запрос с задержкой 150 мс, а синхронный тест эту задержку
     переждать не может — она срабатывает в следующем тике событий. */
  function setQuery(value) {
    input.value = value;
    if (window.Fleur && window.Fleur.setSearch) window.Fleur.setSearch(value);
    else input.dispatchEvent(new Event("input"));
  }
  function waitFor(ms) {
    const start = Date.now();
    while (Date.now() - start < ms) { /* синхронное ожидание, чтобы дебаунс успел сработать */ }
  }

  /* ---------- исходное состояние ---------- */
  add("3.1", "Исходно пустой поисковый запрос", "Показаны все карточки каталога",
    "видно карточек: " + visible().length + " из " + cards.length, visible().length === cards.length);

  /* ---------- поиск ---------- */
  setQuery("пион");
  waitFor(260);
  const peony = visible();
  add("3.2", "Поиск по слову «пион»", "Выдача сужается до букетов с пионами",
    "видно: " + peony.length + " (" + peony.map(function (c) { return c.querySelector("h3").textContent; }).join(", ") + ")",
    peony.length === 3 && peony.every(function (c) { return /пион/i.test(c.textContent); }));

  setQuery("астра");
  waitFor(260);
  add("3.3", "Поиск без совпадений", "Ноль результатов и сообщение о пустой выдаче",
    "видно: " + visible().length + ", сообщение показано: " + (!empty.hidden) + ", счётчик: " + count.textContent,
    visible().length === 0 && !empty.hidden && count.textContent === "0");

  setQuery("%$#");
  waitFor(260);
  add("3.4", "Специальные символы в запросе", "Запрос не ломает поиск, выдача пустая",
    "видно: " + visible().length + ", ошибок страницы нет", visible().length === 0 && !empty.hidden);

  setQuery("роза 15");
  waitFor(260);
  add("3.5", "Запрос в другой словоформе («роза» при «15 роз»)", "Запрос находит букет из роз",
    "видно: " + visible().length + " — поиск сравнивает подстроки без словоформ",
    visible().length > 0);

  setQuery("тюльпан");
  waitFor(260);
  const tulip = visible();
  const cardLink = tulip.length ? tulip[0].querySelector("a") : null;
  add("3.6", "Переход в карточку товара из выдачи", "Карточка ведёт на детальную страницу товара",
    cardLink ? "ссылка есть" : "карточек-ссылок нет: детальные страницы товаров не сверстаны", !!cardLink);

  /* ---------- фильтры ---------- */
  setQuery("");
  waitFor(260);
  document.querySelector("[data-reset]").click();
  waitFor(100);

  const occasionWedding = document.querySelector('input[data-f="occasion"][value="wedding"]');
  occasionWedding.checked = true;
  occasionWedding.dispatchEvent(new Event("change"));
  add("4.1", "Фильтр по поводу «Свадьба»", "Показаны только свадебные букеты",
    "видно: " + visible().length, visible().length > 0 && visible().length < cards.length);

  document.querySelector("[data-reset]").click();
  waitFor(100);
  const peonyBox = document.querySelector('input[data-f="flower"][value="peony"]');
  peonyBox.checked = true;
  peonyBox.dispatchEvent(new Event("change"));
  const peonyFiltered = visible();
  add("4.2", "Фильтр по цветам «Пионы»", "Показаны букеты с пионами, остальные скрыты",
    "видно: " + peonyFiltered.length,
    peonyFiltered.length > 0 && peonyFiltered.length < cards.length &&
    peonyFiltered.every(function (c) { return /peony/.test(c.dataset.flowers); }));

  document.querySelector("[data-reset]").click();
  waitFor(100);
  const range = document.querySelector("[data-price-range]");
  range.value = 3000;
  range.dispatchEvent(new Event("input"));
  const cheapOnly = visible();
  add("4.3", "Фильтр по цене (ползунок на 3000 ₽)", "Остаются букеты не дороже 3000 ₽",
    "видно: " + cheapOnly.length + " при потолке 3000 ₽",
    cheapOnly.length > 0 && cheapOnly.every(function (c) { return parseInt(c.dataset.price, 10) <= 3000; }));

  document.querySelector("[data-reset]").click();
  waitFor(100);
  add("4.4", "Сброс фильтров", "Возвращаются все карточки",
    "видно: " + visible().length, visible().length === cards.length);

  sort.value = "cheap";
  sort.dispatchEvent(new Event("change"));
  waitFor(100);
  const order = Array.prototype.slice.call(list.querySelectorAll(".card:not([hidden])"))
    .map(function (c) { return parseInt(c.dataset.price, 10); });
  const sorted = order.every(function (value, index) { return index === 0 || order[index - 1] <= value; });
  add("4.5", "Сортировка по цене (выпадающий список)", "Карточки идут от дешёвых к дорогим",
    "цены: " + order.join(" → "), sorted && order.length > 1);

  const options = Array.prototype.slice.call(sort.options);
  add("4.6", "Выпадающий список сортировки", "Список содержит три варианта и выбран один",
    "вариантов: " + options.length + " (" + options.map(function (o) { return o.text; }).join("; ") + ")",
    options.length === 3);

  /* ---------- инфографика ---------- */
  const images = Array.prototype.slice.call(document.images);
  const broken = images.filter(function (img) { return !img.complete || img.naturalWidth === 0; });
  add("5.1", "Загрузка изображений", "Все теги img загружены",
    "изображений: " + images.length + ", битых: " + broken.length +
    (broken.length ? " (" + broken.map(function (i) { return i.getAttribute("src"); }).join(", ") + ")" : ""),
    broken.length === 0);

  const sheets = document.styleSheets.length;
  const bg = getComputedStyle(document.body).backgroundColor;
  add("5.2", "Загрузка стилей", "Таблица стилей подключена, фон страницы задан",
    "таблиц стилей: " + sheets + ", фон body: " + bg, sheets > 0 && bg !== "rgba(0, 0, 0, 0)");

  const art = Array.prototype.slice.call(document.querySelectorAll("[data-bouquet]"));
  const drawn = art.filter(function (node) { return node.querySelector("svg"); }).length;
  add("5.3", "Отрисовка иллюстраций букетов", "Каждый контейнер букета содержит нарисованный SVG",
    "контейнеров: " + art.length + ", с SVG: " + drawn, art.length > 0 && drawn === art.length);

  const boxes = visible().map(function (card) { return card.getBoundingClientRect(); });
  let overlaps = 0;
  for (let i = 1; i < boxes.length; i++) {
    const a = boxes[i - 1];
    const b = boxes[i];
    if (a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) overlaps++;
  }
  add("5.4", "Наложение карточек друг на друга", "Карточки не пересекаются",
    "пересечений: " + overlaps, overlaps === 0);

  /* ---------- смоук ---------- */
  add("6.1", "Сайт открывается и доступен", "Страница загружена полностью",
    "document.readyState = " + document.readyState, document.readyState === "complete");

  const logo = document.querySelector(".logo-img");
  add("6.2", "Логотип на странице", "Логотип отображается из SVG-файла",
    logo && logo.naturalWidth > 0 ? "logo/logo-primary.svg, ширина " + logo.naturalWidth + "px" : "логотип не загружен",
    !!logo && logo.naturalWidth > 0);

  const badge = document.querySelector(".count-badge");
  const before = badge ? parseInt(badge.textContent, 10) : 0;
  document.querySelector("[data-cart]").click();
  waitFor(120);
  const after = badge ? parseInt(badge.textContent, 10) : 0;
  const toast = document.querySelector(".toast");
  add("6.3", "Добавление товара в корзину", "Счётчик увеличивается, появляется уведомление",
    "счётчик: " + before + " → " + after + ", уведомление: " + (toast ? "«" + toast.textContent + "»" : "нет"),
    after === before + 1 && !!toast);

  return JSON.stringify({ page: "catalog.html", checks: results });
})();
