import { dataFile, requestsFile, resetRequests, resetReviews } from "./store.js";

await resetReviews();
await resetRequests();
console.log(`The reviews are back to the seed (${dataFile}).`);
console.log(`The requests are cleared (${requestsFile}).`);
