const TOTAL_SEATS = 12;
const STORAGE_KEY = "larkspur-rsvp-2026-12-04";

const GUESTS = [
  "Maya Chen",
  "Theo Okafor",
  "Priya Raman",
  "Jonas Weber",
  "Lucía Ortega",
  "Sam Whitfield",
  "Hana Sato",
  "Marcus Bell",
  "Ingrid Larsen",
  "Omar Haddad",
];

const OPEN_SEATS = TOTAL_SEATS - GUESTS.length;

const $ = (id) => document.getElementById(id);

const els = {
  ring: $("seat-ring"),
  list: $("guest-list"),
  left: $("seats-left"),
  word: $("seats-word"),
  waitNote: $("waitlist-note"),
  form: $("rsvp-form"),
  formTitle: $("form-title"),
  formSub: $("form-sub"),
  submitLabel: $("submit-label"),
  name: $("name"),
  email: $("email"),
  error: $("form-error"),
  submit: $("submit-btn"),
  confirmation: $("confirmation"),
  seal: $("seal"),
  confirmSeat: $("confirm-seat"),
  confirmWait: $("confirm-wait"),
  confirmPlace: $("confirm-place"),
  reset: $("reset-btn"),
  promoBanner: $("promo-banner"),
  promoNote: $("promo-note"),
  formNotice: $("form-notice"),
  cancelBtn: $("cancel-btn"),
  cancelConfirm: $("cancel-confirm"),
  cancelQuestion: $("cancel-question"),
  cancelYes: $("cancel-yes"),
  cancelNo: $("cancel-no"),
};

const emptyState = () => ({ entries: [], current: null, lastPromotion: null });

let notice = "";

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const state = raw ? JSON.parse(raw) : null;
    if (state && Array.isArray(state.entries)) return state;
  } catch {}
  return emptyState();
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

let state = load();

if (new URLSearchParams(location.search).has("reset")) {
  state = emptyState();
  persist();
  history.replaceState(null, "", location.pathname);
}

const seated = () => state.entries.slice(0, OPEN_SEATS);
const waiting = () => state.entries.slice(OPEN_SEATS);

function statusOf(entry) {
  const index = state.entries.indexOf(entry);
  return index < OPEN_SEATS
    ? { seated: true }
    : { seated: false, place: index - OPEN_SEATS + 1 };
}

function ordinal(n) {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;
}

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function currentEntry() {
  return state.entries.find((e) => e.email === state.current) || null;
}

function renderTable(current) {
  const guests = [...GUESTS.map((name) => ({ name })), ...seated()];
  const left = TOTAL_SEATS - guests.length;

  els.ring.replaceChildren(
    ...Array.from({ length: TOTAL_SEATS }, (_, i) => {
      const seat = document.createElement("li");
      seat.style.setProperty("--angle", `${(360 / TOTAL_SEATS) * i - 90}deg`);
      const guest = guests[i];
      if (guest) {
        const promoted = guest.email && guest.email === state.lastPromotion?.email;
        seat.className = `seat taken${guest === current ? " you" : ""}${promoted ? " promoted" : ""}`;
        seat.textContent = initials(guest.name);
        seat.title = guest.name;
      } else {
        seat.className = "seat open";
      }
      return seat;
    })
  );

  els.list.replaceChildren(
    ...guests.map((guest) => {
      const li = document.createElement("li");
      li.textContent = guest.name;
      if (guest === current) li.className = "you";
      return li;
    })
  );

  const promo = state.lastPromotion;
  els.promoBanner.hidden = !promo;
  if (promo) {
    const strong = document.createElement("strong");
    strong.textContent = promo.name;
    els.promoBanner.replaceChildren(
      "✦ A seat opened up — ",
      strong,
      " moved up from the waitlist and is now at the table."
    );
  }

  els.left.textContent = left === 0 ? "No" : String(left);
  els.word.textContent = left === 1 ? "seat" : "seats";

  const queue = waiting().length;
  els.waitNote.hidden = left > 0;
  if (left === 0 && queue === 0) {
    els.waitNote.replaceChildren("The table is full. The waitlist is open.");
  } else if (left === 0) {
    const strong = document.createElement("strong");
    strong.textContent = `${queue} ${queue === 1 ? "person is" : "people are"}`;
    els.waitNote.replaceChildren("The table is full. ", strong, " on the waitlist.");
  }

  return left;
}

function renderForm(left) {
  if (left > 0) {
    els.formTitle.textContent = "Save your seat";
    els.formSub.textContent = "Leave your name and email and we'll hold a place for you.";
    els.submitLabel.textContent = "Count me in";
  } else {
    const next = waiting().length + 1;
    els.formTitle.textContent = "Join the waitlist";
    els.formSub.textContent = `All twelve seats are taken. Leave your name and email and you'll be ${ordinal(next)} in line if a seat opens up.`;
    els.submitLabel.textContent = "Put me on the waitlist";
  }
}

function renderConfirmation(entry) {
  const status = statusOf(entry);
  els.confirmSeat.hidden = !status.seated;
  els.confirmWait.hidden = status.seated;
  els.seal.className = status.seated ? "seal" : "seal wait";
  els.seal.textContent = status.seated ? "✦" : `#${status.place}`;
  if (!status.seated) els.confirmPlace.textContent = ordinal(status.place);
  els.promoNote.hidden = !(status.seated && entry.promotedAt);
  els.cancelQuestion.textContent = status.seated
    ? "Give up your seat? The first person on the waitlist will get it."
    : "Leave the waitlist?";
  els.cancelBtn.textContent = status.seated
    ? "Can't make it? Cancel my RSVP"
    : "Leave the waitlist";
  els.cancelBtn.hidden = false;
  els.cancelConfirm.hidden = true;
  els.confirmation.querySelectorAll(".confirm-name").forEach((el) => {
    el.textContent = entry.name.split(/\s+/)[0];
  });
  els.confirmation.querySelectorAll(".confirm-email").forEach((el) => {
    el.textContent = entry.email;
  });
}

function render() {
  const current = currentEntry();
  const left = renderTable(current);
  els.form.hidden = Boolean(current);
  els.confirmation.hidden = !current;
  els.formNotice.hidden = !notice;
  els.formNotice.textContent = notice;
  if (current) renderConfirmation(current);
  else renderForm(left);
}

function cancel(entry) {
  const index = state.entries.indexOf(entry);
  if (index === -1) return;
  const wasSeated = index < OPEN_SEATS;
  state.entries.splice(index, 1);

  if (state.lastPromotion?.email === entry.email) state.lastPromotion = null;

  let promoted = null;
  if (wasSeated && state.entries.length >= OPEN_SEATS) {
    promoted = state.entries[OPEN_SEATS - 1];
    promoted.promotedAt = new Date().toISOString();
    state.lastPromotion = { name: promoted.name, email: promoted.email, at: promoted.promotedAt };
  }

  const first = entry.name.split(/\s+/)[0];
  notice = wasSeated
    ? promoted
      ? `Your RSVP is cancelled, ${first}. Your seat went to ${promoted.name} from the waitlist.`
      : `Your RSVP is cancelled, ${first}. Your seat is open again.`
    : `You've left the waitlist, ${first}.`;

  state.current = null;
  persist();
  els.form.reset();
  render();
  els.formNotice.focus();
}

function showError(message, field) {
  els.error.textContent = message;
  els.error.hidden = false;
  [els.name, els.email].forEach((input) =>
    input.setAttribute("aria-invalid", String(input === field))
  );
  field.focus();
}

function clearError() {
  els.error.hidden = true;
  els.error.textContent = "";
  els.name.removeAttribute("aria-invalid");
  els.email.removeAttribute("aria-invalid");
}

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  clearError();

  const name = els.name.value.trim().replace(/\s+/g, " ");
  const email = els.email.value.trim().toLowerCase();

  if (name.length < 2) {
    showError("Please tell us your name.", els.name);
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showError("That email doesn't look quite right.", els.email);
    return;
  }

  if (!state.entries.some((e) => e.email === email)) {
    state.entries.push({ name, email, at: new Date().toISOString() });
  }
  state.current = email;
  notice = "";
  persist();
  render();
  els.confirmation.focus();
});

els.cancelBtn.addEventListener("click", () => {
  els.cancelBtn.hidden = true;
  els.cancelConfirm.hidden = false;
  els.cancelNo.focus();
});

els.cancelNo.addEventListener("click", () => {
  els.cancelConfirm.hidden = true;
  els.cancelBtn.hidden = false;
  els.cancelBtn.focus();
});

els.cancelYes.addEventListener("click", () => {
  const current = currentEntry();
  if (current) cancel(current);
});

els.reset.addEventListener("click", () => {
  notice = "";
  state.current = null;
  persist();
  els.form.reset();
  render();
  els.name.focus();
});

render();
