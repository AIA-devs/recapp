import { dataFile, resetIdeas } from "./store.js";

await resetIdeas();
console.log(`The board is back to its first six ideas (${dataFile}).`);
