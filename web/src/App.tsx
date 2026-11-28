import { RecapList } from "./list/RecapList";
import { RecapPage } from "./recap/RecapPage";

const RECAP_PATH = /^\/r\/(.+)$/;

function decoded(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export function App() {
  const id = RECAP_PATH.exec(window.location.pathname)?.[1];
  if (id !== undefined) return <RecapPage id={decoded(id)} />;
  return <RecapList />;
}
