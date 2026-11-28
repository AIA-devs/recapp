import { dataDir, resetData } from "./store.js";

await resetData();
console.log(`Lockers, parcels and the SMS log are back to the seed (${dataDir}).`);
