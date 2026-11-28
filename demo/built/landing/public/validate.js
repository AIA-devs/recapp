// Shared by the browser (live hints) and the server (the real check).
export const cleaningKinds = {
  standard: "Standard cleaning",
  deep: "Deep cleaning",
  renovation: "After renovation",
};

// Returns { values, errors }. `values` is cleaned up; `errors` maps a field name to a message.
export function validateRequest(input) {
  const data = input && typeof input === "object" ? input : {};
  const text = (value) => (typeof value === "string" ? value.trim() : "");
  const values = {
    name: text(data.name),
    phone: text(data.phone),
    kind: text(data.kind),
    comment: text(data.comment),
  };
  const errors = {};

  if (!values.name) errors.name = "Enter your name.";
  else if (values.name.length < 2) errors.name = "The name is too short: use at least 2 characters.";
  else if (values.name.length > 60) errors.name = "The name is too long: use at most 60 characters.";

  if (!values.phone) {
    errors.phone = "Enter your phone number.";
  } else {
    // US number: optional +1 or 1, then area code and number, each starting with 2-9.
    const digits = values.phone.replace(/[\s().-]/g, "");
    const match = /^(?:\+?1)?([2-9]\d{2})([2-9]\d{2})(\d{4})$/.exec(digits);
    if (!/^\+?[\d\s().-]+$/.test(values.phone) || !match) {
      errors.phone = "Enter a US phone number with area code, like (212) 555-0147.";
    } else {
      values.phone = `(${match[1]}) ${match[2]}-${match[3]}`;
    }
  }

  if (!values.kind) errors.kind = "Choose the kind of cleaning.";
  else if (!Object.hasOwn(cleaningKinds, values.kind)) errors.kind = "Choose one of the listed kinds of cleaning.";

  if (values.comment.length > 500) errors.comment = "The comment is too long: use at most 500 characters.";

  return { values, errors };
}
