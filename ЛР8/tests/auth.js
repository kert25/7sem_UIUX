/* Проверки формы регистрации и авторизации (ЛР8, задание 1).
   Запуск: cdp.js run --file ЛР7/auth.html --eval-file ЛР8/tests/auth.js
   Возвращает JSON-массив: id, проверка, ожидание, факт, статус. */
(function () {
  "use strict";

  const results = [];
  function add(id, title, expected, actual, ok) {
    results.push({
      id: id,
      title: title,
      expected: expected,
      actual: actual,
      status: ok ? "PASS" : "FAIL"
    });
  }

  /* Подготовка данных: убираем тестового пользователя прошлого прогона,
     но сохраняем демонстрационный заблокированный аккаунт — иначе сценарий
     «заблокирован» проверять не на чем. */
  try {
    const users = JSON.parse(localStorage.getItem("fleur:users") || "{}");
    delete users["maria@example.ru"];
    users["blocked@fleur.ru"] = { name: "Заблокированный клиент", password: "123456", blocked: true };
    localStorage.setItem("fleur:users", JSON.stringify(users));
  } catch (error) { /* игнорируем */ }

  const registerTab = document.querySelector('[data-tab="register"]');
  const loginTab = document.querySelector('[data-tab="login"]');
  const registerForm = document.querySelector('[data-auth="register"]');
  const loginForm = document.querySelector('[data-auth="login"]');
  const modal = document.querySelector("[data-modal]");

  function showRegister() { registerTab.click(); }
  function showLogin() { loginTab.click(); }
  function fill(form) {
    for (let i = 1; i < arguments.length; i += 2) {
      const field = form.querySelector('[name="' + arguments[i] + '"]');
      if (field) {
        if (field.type === "checkbox") field.checked = !!arguments[i + 1];
        else field.value = arguments[i + 1];
        field.dispatchEvent(new Event("input"));
      }
    }
  }
  function errors(form) { return form.querySelectorAll(".field.is-error").length; }
  function note(form) {
    const box = form.querySelector("[data-auth-note]");
    return box && !box.hidden ? box.textContent : "";
  }
  function closeModal() {
    if (modal && !modal.hidden) document.querySelector("[data-modal-close]").click();
  }

  /* 1. Заполнение поля формы */
  showRegister();
  fill(registerForm, "name", "Мария", "email", "maria@example.ru");
  const nameValue = registerForm.querySelector('[name="name"]').value;
  const emailValue = registerForm.querySelector('[name="email"]').value;
  add("1.1", "Заполнение поля формы", "Введённый текст остаётся в поле",
    'name="' + nameValue + '", email="' + emailValue + '"', nameValue === "Мария" && emailValue === "maria@example.ru");

  /* 2. Валидация обязательных полей */
  fill(registerForm, "name", "", "email", "", "password", "", "password2", "");
  registerForm.requestSubmit();
  add("1.2", "Валидация обязательных полей", "Пустая форма не отправляется, ошибки у обязательных полей",
    "ошибок: " + errors(registerForm) + ", сообщение: «" + note(registerForm) + "»",
    errors(registerForm) === 4 && registerForm.querySelector("[data-auth-note]").classList.contains("is-bad"));

  /* 3. Формат почты и длина пароля */
  fill(registerForm, "name", "Мария", "email", "maria@", "password", "12", "password2", "12");
  registerForm.requestSubmit();
  add("1.3", "Проверка формата почты и длины пароля", "Ошибки у почты и пароля",
    "ошибок: " + errors(registerForm), errors(registerForm) === 2);

  /* 4. Несовпадение паролей */
  fill(registerForm, "email", "maria@example.ru", "password", "123456", "password2", "654321");
  registerForm.requestSubmit();
  const mismatchText = registerForm.querySelector('[name="password2"]').closest(".field").querySelector("[data-err]").textContent;
  add("1.4", "Совпадение паролей", "Ошибка «Пароли не совпадают»", "текст ошибки: «" + mismatchText + "»",
    /совпада/i.test(mismatchText));

  /* 5. Необязательные поля не блокируют отправку (чекбокс «Запомнить меня» на входе) */
  showLogin();
  fill(loginForm, "email", "maria@example.ru", "password", "123456");
  const remember = loginForm.querySelector('[name="remember"]');
  if (remember) remember.checked = false;
  loginForm.requestSubmit();
  add("1.5", "Валидация необязательных полей", "Снятый чекбокс не мешает отправке формы",
    "сообщение: «" + note(loginForm).slice(0, 40) + "»", /не найден|пароль/i.test(note(loginForm)));

  /* 6. Регистрация нового пользователя и всплывающее окно */
  showRegister();
  fill(registerForm, "name", "Мария", "email", "maria@example.ru", "password", "123456", "password2", "123456", "consent", true);
  registerForm.requestSubmit();
  const modalShown = modal && !modal.hidden;
  add("1.6", "Всплывающее окно об успешной регистрации", "Окно подтверждения с заголовком",
    (modalShown ? "окно показано: «" + document.querySelector("[data-modal-title]").textContent + "»" : "окно не показано"),
    modalShown);
  closeModal();

  /* 7. Отправка формы регистрации */
  add("1.7", "Отправка формы по кнопке", "Форма обрабатывается и показывает результат",
    "сообщение: «" + note(registerForm).slice(0, 60) + "»", /создан/i.test(note(registerForm)));

  /* 8. Повторная регистрация на ту же почту */
  fill(registerForm, "name", "Мария", "email", "maria@example.ru", "password", "123456", "password2", "123456", "consent", true);
  registerForm.requestSubmit();
  add("1.8", "Регистрация существующего пользователя", "Сообщение «почта уже занята»",
    "сообщение: «" + note(registerForm).slice(0, 55) + "»", /занята/i.test(note(registerForm)));

  /* 9. Письмо на почту */
  add("1.9", "Письмо после регистрации", "Письмо уходит на указанную почту",
    "не выполняется: серверной части нет, отправка писем не реализована", false);

  /* 10. Вход с верным паролем */
  showLogin();
  fill(loginForm, "email", "maria@example.ru", "password", "123456");
  loginForm.requestSubmit();
  add("2.1", "Авторизация: верный логин и пароль", "Сообщение об успешном входе",
    "сообщение: «" + note(loginForm).slice(0, 45) + "»", /вошли/i.test(note(loginForm)));

  /* 11. Вход с неверным паролем */
  fill(loginForm, "email", "maria@example.ru", "password", "000000");
  loginForm.requestSubmit();
  add("2.2", "Авторизация: неверный пароль", "Сообщение «Неверный пароль»",
    "сообщение: «" + note(loginForm).slice(0, 45) + "»", /неверный пароль/i.test(note(loginForm)));

  /* 12. Вход с несуществующим логином */
  fill(loginForm, "email", "nobody@example.ru", "password", "123456");
  loginForm.requestSubmit();
  add("2.3", "Авторизация: пользователя нет в системе", "Сообщение «пользователь не найден»",
    "сообщение: «" + note(loginForm).slice(0, 45) + "»", /не найден/i.test(note(loginForm)));

  /* 13. Заблокированный пользователь */
  fill(loginForm, "email", "blocked@fleur.ru", "password", "123456");
  loginForm.requestSubmit();
  add("2.4", "Авторизация: заблокированный пользователь", "Сообщение о блокировке и телефон",
    "сообщение: «" + note(loginForm).slice(0, 60) + "»", /заблокирован/i.test(note(loginForm)));

  /* 14. Обязательные поля помечены звёздочкой */
  const labels = Array.prototype.slice.call(document.querySelectorAll(".auth-form label[for]"));
  const starred = labels.filter(function (label) { return /\*/.test(label.textContent); }).length;
  const requiredInputs = document.querySelectorAll(".auth-form .input[required]").length;
  add("2.5", "Обязательные поля помечены звёздочкой", "Число звёздочек равно числу обязательных полей",
    "звёздочек: " + starred + ", обязательных полей: " + requiredInputs, starred === requiredInputs);

  return JSON.stringify({ page: "auth.html", checks: results });
})();
