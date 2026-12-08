import { focusQuietly } from "./dom.js";
import { acceptedEmail } from "./email.js";

const INVALID = "Check the email address.";
const FAILED = "That didn’t go through. Try again in a minute.";

function start(): void {
  const found = document.getElementById("access");
  if (!found) return;
  const form = found as HTMLFormElement;
  const target = document.getElementById("cta") || form;
  const input = form.querySelector(".access-input") as HTMLInputElement;
  const trap = form.querySelector(".access-trap") as HTMLInputElement;
  const submit = form.querySelector(".access-submit") as HTMLElement;
  const status = form.querySelector(".access-status") as HTMLElement;
  const label = submit.textContent;
  let sending = false;

  function sent(): boolean {
    return form.getAttribute("data-state") === "sent";
  }

  function say(text: string): void {
    status.textContent = text;
  }

  function invalid(): void {
    say(INVALID);
    input.setAttribute("aria-invalid", "true");
    input.focus();
  }

  function finish(): void {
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
    const email = input.value.trim();
    if (!acceptedEmail(email)) {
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
      body: JSON.stringify({ email: email, page: location.pathname, check: trap.value }),
    })
      .then(function (response) {
        finish();
        if (response.ok) {
          say("Thanks. We’ll write to you at " + email + ".");
          focusQuietly(status);
          form.setAttribute("data-state", "sent");
        } else if (response.status === 400) {
          invalid();
        } else {
          say(FAILED);
        }
      })
      .catch(function () {
        finish();
        say(FAILED);
      });
  });

  function focusInput(): void {
    if (sent()) return;
    focusQuietly(input);
  }

  function inView(): boolean {
    const box = input.getBoundingClientRect();
    return box.top >= 0 && box.bottom <= window.innerHeight;
  }

  function goToForm(): void {
    let arrived = false;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    const until = Date.now() + 3000;
    function arrive(): void {
      if (arrived) return;
      arrived = true;
      clearTimeout(quiet);
      window.removeEventListener("scroll", settle);
      if (inView()) focusInput();
    }
    function check(): void {
      if (inView() || Date.now() >= until) arrive();
      else settle();
    }
    function settle(): void {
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
}

start();
