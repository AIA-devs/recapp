(function () {
  var form = document.getElementById("access");
  if (!form) return;
  var target = document.getElementById("cta") || form;
  var input = form.querySelector(".access-input");
  var trap = form.querySelector(".access-trap");
  var submit = form.querySelector(".access-submit");
  var status = form.querySelector(".access-status");
  var EMAIL = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
  var INVALID = "Check the email address.";
  var FAILED = "That didn’t go through. Try again in a minute.";
  var label = submit.textContent;
  var sending = false;

  function sent() {
    return form.getAttribute("data-state") === "sent";
  }

  function say(text) {
    status.textContent = text;
  }

  function invalid() {
    say(INVALID);
    input.setAttribute("aria-invalid", "true");
    input.focus();
  }

  function finish() {
    sending = false;
    submit.removeAttribute("aria-disabled");
    submit.textContent = label;
  }

  input.addEventListener("input", function () {
    if (sent()) return;
    input.removeAttribute("aria-invalid");
    say("");
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (sending || sent()) return;
    var email = input.value.trim();
    if (email.length > 254 || !EMAIL.test(email)) {
      invalid();
      return;
    }
    sending = true;
    submit.setAttribute("aria-disabled", "true");
    submit.textContent = "Sending…";
    say("");
    fetch("/api/access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: email, page: location.pathname, check: trap.value })
    }).then(function (response) {
      finish();
      if (response.ok) {
        say("Thanks. We’ll write to you at " + email + ".");
        try {
          status.focus({ preventScroll: true });
        } catch (error) {}
        form.setAttribute("data-state", "sent");
      } else if (response.status === 400) {
        invalid();
      } else {
        say(FAILED);
      }
    }).catch(function () {
      finish();
      say(FAILED);
    });
  });

  function focusInput() {
    if (sent()) return;
    try {
      input.focus({ preventScroll: true });
    } catch (error) {}
  }

  function inView() {
    var box = input.getBoundingClientRect();
    return box.top >= 0 && box.bottom <= window.innerHeight;
  }

  function goToForm() {
    var arrived = false;
    var quiet = null;
    var until = Date.now() + 3000;
    function arrive() {
      if (arrived) return;
      arrived = true;
      clearTimeout(quiet);
      window.removeEventListener("scroll", settle);
      if (inView()) focusInput();
    }
    function check() {
      if (inView() || Date.now() >= until) arrive();
      else settle();
    }
    function settle() {
      clearTimeout(quiet);
      quiet = setTimeout(check, 180);
    }
    window.addEventListener("scroll", settle);
    settle();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  document.querySelectorAll('[data-action="access"]').forEach(function (button) {
    button.addEventListener("click", function (event) {
      event.preventDefault();
      goToForm();
    });
  });
})();
