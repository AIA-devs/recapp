import { validateRequest } from "/validate.js";

const list = document.getElementById("reviews-list");
const error = document.getElementById("reviews-error");

function stars(rating) {
  return "★★★★★".slice(0, rating) + "☆☆☆☆☆".slice(0, 5 - rating);
}

function reviewCard(review) {
  const card = document.createElement("figure");
  card.className = "review";
  const rating = document.createElement("div");
  rating.className = "stars";
  rating.textContent = stars(review.rating);
  rating.setAttribute("aria-label", `Rated ${review.rating} out of 5`);
  const text = document.createElement("blockquote");
  text.textContent = review.text;
  const author = document.createElement("figcaption");
  author.textContent = review.author;
  card.append(rating, text, author);
  return card;
}

async function loadReviews() {
  try {
    const response = await fetch("/api/reviews");
    if (!response.ok) throw new Error(String(response.status));
    list.replaceChildren(...(await response.json()).map(reviewCard));
  } catch {
    error.hidden = false;
  }
}

loadReviews();

// Request form
const form = document.getElementById("request-form");
const done = document.getElementById("request-done");
const formError = document.getElementById("form-error");
const fields = ["name", "phone", "kind", "comment"];

function showError(field, message) {
  const input = document.getElementById("f-" + field);
  const hint = document.getElementById("e-" + field);
  hint.textContent = message ?? "";
  hint.hidden = !message;
  input.setAttribute("aria-invalid", message ? "true" : "false");
}

function showErrors(errors) {
  for (const field of fields) showError(field, errors[field]);
  const first = fields.find((field) => errors[field]);
  if (first) document.getElementById("f-" + first).focus();
}

function formData() {
  return Object.fromEntries(fields.map((field) => [field, form.elements[field].value]));
}

function recheck(field) {
  showError(field, validateRequest(formData()).errors[field]);
}

// Check a field when the visitor leaves it, then keep re-checking while they fix it.
for (const field of fields) {
  const input = form.elements[field];
  input.addEventListener("blur", () => {
    if (input.value.trim() || input.getAttribute("aria-invalid") === "true") recheck(field);
  });
  input.addEventListener("input", () => {
    if (input.getAttribute("aria-invalid") === "true") recheck(field);
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.hidden = true;
  const { values, errors } = validateRequest(formData());
  showErrors(errors);
  if (Object.keys(errors).length) return;

  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const response = await fetch("/api/requests", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(values),
    });
    const body = await response.json().catch(() => ({}));
    if (response.status === 400 && body.errors) return showErrors(body.errors);
    if (!response.ok) throw new Error(String(response.status));
    done.textContent = "Thanks, " + body.name + "! We'll call you back within 15 minutes.";
    done.hidden = false;
    form.hidden = true;
    done.focus();
  } catch {
    formError.textContent = "We could not send your request. Please try again or call us.";
    formError.hidden = false;
  } finally {
    button.disabled = false;
  }
});
