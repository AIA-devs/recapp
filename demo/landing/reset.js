import { dataFile, resetReviews } from "./store.js";

await resetReviews();
console.log(`The reviews are back to the seed (${dataFile}).`);
