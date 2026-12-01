/* Аудит доступности страницы (ЛР9): семантика, подписи, контраст, клавиатура,
   масштабирование. Запуск: cdp.js run --url <адрес> --eval-file ЛР9/tests/a11y.js
   Возвращает JSON с найденными проблемами и числовыми показателями. */
(function () {
  "use strict";

  function parseColor(value) {
    if (!value) return null;
    const match = String(value).match(/rgba?\(([^)]+)\)/);
    if (!match) return null;
    const parts = match[1].split(",").map(function (x) { return parseFloat(x); });
    return { rgb: [parts[0], parts[1], parts[2]], alpha: parts.length > 3 ? parts[3] : 1 };
  }

  function luminance(rgb) {
    const channels = rgb.map(function (value) {
      const v = value / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }

  function contrast(a, b) {
    const l1 = luminance(a);
    const l2 = luminance(b);
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function backgroundOf(element) {
    let node = element;
    while (node && node !== document.documentElement) {
      const style = getComputedStyle(node);
      const color = parseColor(style.backgroundColor);
      if (color && color.alpha > 0.5) return color.rgb;
      if (style.backgroundImage && style.backgroundImage !== "none") return null;
      node = node.parentElement;
    }
    return [255, 255, 255];
  }

  function ownText(element) {
    let text = "";
    element.childNodes.forEach(function (node) {
      if (node.nodeType === 3) text += node.nodeValue;
    });
    return text.replace(/\s+/g, " ").trim();
  }

  function visible(element) {
    const rect = element.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;
    const style = getComputedStyle(element);
    return style.visibility !== "hidden" && style.display !== "none" && parseFloat(style.opacity) > 0.05;
  }

  const result = {
    url: location.href,
    title: document.title,
    lang: document.documentElement.getAttribute("lang") || "",
    counts: {},
    problems: []
  };

  function problem(kind, detail, wcag) {
    if (result.problems.length < 120) result.problems.push({ kind: kind, detail: detail, wcag: wcag });
  }

  /* ---------- семантика ---------- */
  const headings = Array.prototype.slice.call(document.querySelectorAll("h1,h2,h3,h4,h5,h6"));
  const levels = headings.map(function (h) { return parseInt(h.tagName.charAt(1), 10); });
  let skipped = 0;
  for (let i = 1; i < levels.length; i++) {
    if (levels[i] - levels[i - 1] > 1) skipped++;
  }
  result.counts.headings = headings.length;
  result.counts.h1 = headings.filter(function (h) { return h.tagName === "H1"; }).length;
  result.counts.headingSkips = skipped;
  if (result.counts.h1 !== 1) {
    problem("semantics", "заголовков h1 на странице: " + result.counts.h1, "1.3.1");
  }
  if (skipped > 0) {
    problem("semantics", "пропусков уровней заголовков: " + skipped + " (например, h2 сразу после h4)", "1.3.1");
  }

  const landmarks = {
    header: document.querySelectorAll("header, [role=banner]").length,
    nav: document.querySelectorAll("nav, [role=navigation]").length,
    main: document.querySelectorAll("main, [role=main]").length,
    footer: document.querySelectorAll("footer, [role=contentinfo]").length
  };
  result.counts.landmarks = landmarks;
  if (!landmarks.main) problem("semantics", "нет ориентира main", "1.3.6");
  if (!landmarks.nav) problem("semantics", "нет ориентира nav", "1.3.6");

  const skip = Array.prototype.slice.call(document.querySelectorAll("a[href^='#']")).filter(function (a) {
    return /перейти|содержани|навигац|контенту/i.test(a.textContent);
  });
  result.counts.skipLinks = skip.length;
  if (!skip.length) problem("semantics", "нет ссылки «перейти к содержимому»", "2.4.1");

  /* ---------- изображения ---------- */
  const images = Array.prototype.slice.call(document.images);
  const noAlt = images.filter(function (img) { return !img.hasAttribute("alt"); });
  result.counts.images = images.length;
  result.counts.imagesWithoutAlt = noAlt.length;
  noAlt.slice(0, 5).forEach(function (img) {
    problem("images", "img без атрибута alt: " + (img.getAttribute("src") || "").slice(-60), "1.1.1");
  });

  /* ---------- ссылки ---------- */
  const links = Array.prototype.slice.call(document.querySelectorAll("a[href]"));
  const vague = /^(здесь|тут|подробнее|читать|далее|ссылка|перейти|клик(ните)?|…|\.\.\.)$/i;
  const emptyLinks = links.filter(function (a) {
    const text = (a.textContent || "").replace(/\s+/g, " ").trim();
    return !text && !a.querySelector("img[alt]") && !a.getAttribute("aria-label") && !a.getAttribute("title");
  });
  const vagueLinks = links.filter(function (a) {
    const text = (a.textContent || "").replace(/\s+/g, " ").trim();
    return vague.test(text) && !a.getAttribute("aria-label");
  });
  result.counts.links = links.length;
  result.counts.linksEmpty = emptyLinks.length;
  result.counts.linksVague = vagueLinks.length;
  emptyLinks.slice(0, 4).forEach(function (a) {
    problem("links", "ссылка без доступного имени: " + (a.getAttribute("href") || "").slice(0, 50), "2.4.4");
  });
  vagueLinks.slice(0, 4).forEach(function (a) {
    problem("links", "неинформативный текст ссылки: «" + a.textContent.trim() + "»", "2.4.4");
  });

  /* ---------- формы ---------- */
  const fields = Array.prototype.slice.call(document.querySelectorAll("input, select, textarea"));
  const unlabeled = fields.filter(function (field) {
    if (field.type === "hidden" || field.type === "submit" || field.type === "button") return false;
    if (field.getAttribute("aria-label") || field.getAttribute("aria-labelledby")) return false;
    if (field.id && document.querySelector('label[for="' + field.id + '"]')) return false;
    return !field.closest("label");
  });
  const buttons = Array.prototype.slice.call(document.querySelectorAll("button"));
  const emptyButtons = buttons.filter(function (b) {
    return !(b.textContent || "").trim() && !b.getAttribute("aria-label") && !b.getAttribute("title");
  });
  result.counts.fields = fields.length;
  result.counts.fieldsUnlabeled = unlabeled.length;
  result.counts.buttons = buttons.length;
  result.counts.buttonsEmpty = emptyButtons.length;
  if (unlabeled.length) problem("forms", "полей без подписи: " + unlabeled.length, "3.3.2");
  if (emptyButtons.length) problem("forms", "кнопок без доступного имени: " + emptyButtons.length, "4.1.2");

  /* ---------- контраст ---------- */
  const textElements = Array.prototype.slice.call(document.querySelectorAll("p, li, a, span, td, th, h1, h2, h3, h4, label, button, div"))
    .filter(function (element) { return ownText(element).length > 1 && visible(element); });

  let checked = 0;
  const violations = [];
  textElements.slice(0, 900).forEach(function (element) {
    const style = getComputedStyle(element);
    const color = parseColor(style.color);
    if (!color || color.alpha < 0.5) return;
    const background = backgroundOf(element);
    if (!background) return;
    const size = parseFloat(style.fontSize);
    const bold = parseInt(style.fontWeight, 10) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const need = large ? 3 : 4.5;
    const value = contrast(color.rgb, background);
    checked++;
    if (value < need) {
      violations.push({
        ratio: Math.round(value * 100) / 100,
        need: need,
        size: Math.round(size),
        color: style.color,
        background: "rgb(" + background.join(",") + ")",
        text: ownText(element).slice(0, 40)
      });
    }
  });
  result.counts.textChecked = checked;
  result.counts.contrastViolations = violations.length;
  violations.sort(function (a, b) { return a.ratio - b.ratio; });
  result.contrastExamples = violations.slice(0, 6);
  if (violations.length) {
    problem("contrast", "элементов с контрастом ниже нормы: " + violations.length +
      " (худший " + violations[0].ratio + ":1 при норме " + violations[0].need + ":1)", "1.4.3");
  }

  /* ---------- видимый фокус ---------- */
  const focusable = Array.prototype.slice.call(document.querySelectorAll(
    "a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select, textarea, [tabindex]:not([tabindex='-1'])"
  )).filter(visible);
  let noFocus = 0;
  const noFocusExamples = [];
  focusable.slice(0, 30).forEach(function (element) {
    element.focus({ preventScroll: true });
    const style = getComputedStyle(element);
    const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
    const shadow = style.boxShadow && style.boxShadow !== "none";
    const borderChanged = parseFloat(style.borderWidth) > 1;
    if (!outline && !shadow && !borderChanged) {
      noFocus++;
      if (noFocusExamples.length < 5) {
        noFocusExamples.push((element.tagName + " «" + (element.textContent || element.getAttribute("aria-label") || "").trim().slice(0, 30) + "»").trim());
      }
    }
    element.blur();
  });
  result.counts.focusable = focusable.length;
  result.counts.focusNoIndicator = noFocus;
  result.focusExamples = noFocusExamples;
  if (noFocus > 0) {
    problem("keyboard", "элементов без видимого индикатора фокуса: " + noFocus + " из " + Math.min(30, focusable.length) + " проверенных", "2.4.7");
  }

  const negativeTab = document.querySelectorAll("a[href][tabindex='-1'], button[tabindex='-1']").length;
  result.counts.negativeTabindex = negativeTab;
  if (negativeTab > 0) problem("keyboard", "интерактивных элементов с tabindex=-1: " + negativeTab, "2.1.1");

  /* ---------- масштабирование ---------- */
  const beforeWidth = document.documentElement.scrollWidth;
  const beforeClient = document.documentElement.clientWidth;
  document.documentElement.style.zoom = "2";
  const zoomedWidth = document.documentElement.scrollWidth;
  const zoomedClient = document.documentElement.clientWidth;
  document.documentElement.style.zoom = "";
  result.counts.zoomOverflow = zoomedWidth - zoomedClient;
  result.counts.zoomBase = beforeWidth - beforeClient;
  if (zoomedWidth > zoomedClient + 4) {
    problem("zoom", "при масштабе 200 % появляется горизонтальная прокрутка: " + (zoomedWidth - zoomedClient) + " px", "1.4.4");
  }

  /* ---------- язык и заголовок ---------- */
  if (!result.lang) problem("semantics", "не указан язык страницы (lang)", "3.1.1");
  if (!result.title) problem("semantics", "пустой title", "2.4.2");

  return JSON.stringify(result);
})();
