(function () {
  var form = document.getElementById("access");
  if (!form) return;
  var target = document.getElementById("cta") || form;
  var input = form.querySelector(".access-input");
  var trap = form.querySelector(".access-trap");
  var submit = form.querySelector(".access-submit");
  var status = form.querySelector(".access-status");
  var EMAIL = /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[^\s@<>()",;:\\.]{2,}$/;
  var INVALID = "Check the email address.";
  var FAILED = "That didn’t go through. Try again in a minute.";
  var label = submit.textContent;
  var sending = false;

  function say(text) {
    status.textContent = text;
    status.hidden = text === "";
  }

  function invalid() {
    say(INVALID);
    input.setAttribute("aria-invalid", "true");
    input.focus();
  }

  function finish() {
    sending = false;
    submit.disabled = false;
    submit.textContent = label;
  }

  input.addEventListener("input", function () {
    if (form.getAttribute("data-state") === "sent") return;
    input.removeAttribute("aria-invalid");
    say("");
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (sending || form.getAttribute("data-state") === "sent") return;
    var email = input.value.trim();
    if (email.length > 254 || !EMAIL.test(email)) {
      invalid();
      return;
    }
    sending = true;
    submit.disabled = true;
    submit.textContent = "Sending…";
    say("");
    fetch("/api/access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: email, page: location.pathname, website: trap.value })
    }).then(function (response) {
      finish();
      if (response.ok) {
        form.setAttribute("data-state", "sent");
        say("Thanks. We’ll write to you at " + email + ".");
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
    if (form.getAttribute("data-state") === "sent") return;
    try {
      input.focus({ preventScroll: true });
    } catch (error) {}
  }

  function goToForm() {
    var arrived = false;
    var quiet = null;
    var cap = setTimeout(arrive, 2500);
    function arrive() {
      if (arrived) return;
      arrived = true;
      clearTimeout(quiet);
      clearTimeout(cap);
      window.removeEventListener("scroll", settle);
      focusInput();
    }
    function settle() {
      clearTimeout(quiet);
      quiet = setTimeout(arrive, 180);
    }
    window.addEventListener("scroll", settle);
    quiet = setTimeout(arrive, 180);
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  document.querySelectorAll('[data-action="access"]').forEach(function (button) {
    button.addEventListener("click", function (event) {
      event.preventDefault();
      goToForm();
    });
  });
})();
