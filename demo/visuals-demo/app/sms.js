import { loadSms, saveSms } from "./store.js";

export class GatewayBusy extends Error {
  constructor() {
    super("The SMS gateway is busy: it takes one message every 2 seconds. Try again later.");
    this.name = "GatewayBusy";
  }
}

export class Unreachable extends Error {
  constructor(phone) {
    super(`The number ${phone} cannot be reached.`);
    this.name = "Unreachable";
  }
}

const GAP_MS = 2000;
let lastAccepted = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendSms(phone, text) {
  await sleep(300);
  const now = Date.now();
  if (now - lastAccepted < GAP_MS) throw new GatewayBusy();
  if (phone.replace(/\D/g, "").endsWith("00")) throw new Unreachable(phone);
  lastAccepted = now;
  const messages = await loadSms();
  const message = { id: `sms-${messages.length + 1}`, to: phone, text, at: new Date(now).toISOString() };
  messages.push(message);
  await saveSms(messages);
  return message;
}
