import { dataFile, resetInbox } from "./store.js";

await resetInbox();
console.log(`The inbox is back to the seed (${dataFile}).`);
