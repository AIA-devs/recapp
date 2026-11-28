import { useEffect, useState, type FormEvent } from "react";
import { formatHash, parseRef, routeOfRef, type Route } from "./data/address";
import { findScene, sceneById, scenesOf, type Section } from "./data/scenes";
import { AnimationsPage, SignsPage } from "./pages/CatalogPages";
import { GalleryPage } from "./pages/GalleryPage";
import { ScenePage } from "./pages/ScenePage";
import { navigate, useRoute } from "./state/route";
import { setView, useView } from "./state/view";
import { viewFromRecord } from "./state/viewParams";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { Segmented } from "./ui/Segmented";

interface Tab {
  id: Section | "gallery";
  label: string;
  route: Route;
}

function firstOf(section: Section): string {
  return scenesOf(section)[0]?.id ?? "";
}

const TABS: Tab[] = [
  { id: "templates", label: "Templates", route: { page: "scene", path: "", query: {} } },
  { id: "animations", label: "Animations", route: { page: "animations", path: "", query: {} } },
  { id: "signs", label: "Signs", route: { page: "signs", path: "", query: {} } },
  { id: "generated", label: "By the model", route: { page: "scene", path: firstOf("generated"), query: {} } },
  { id: "gallery", label: "Gallery", route: { page: "gallery", path: "", query: {} } },
];

function GoTo() {
  const [text, setText] = useState("");
  const [missed, setMissed] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const ref = parseRef(text);
    const entry = findScene(ref?.scene ?? text);
    if (!entry) return setMissed(true);
    setMissed(false);
    setText("");
    navigate(routeOfRef({ scene: entry.id, step: ref?.step ?? 0, ms: ref?.ms ?? null, action: ref?.action ?? null }));
  };
  return (
    <form className="goto" onSubmit={submit}>
      <input type="text" value={text} onChange={(event) => setText(event.target.value)} placeholder="Go to: flow/order-emails step 4" aria-label="Go to an address" aria-invalid={missed || undefined} title="Paste or type an address: a scene, a step, a time. A number like A12 or S03 works too." />
    </form>
  );
}

export function App() {
  const route = useRoute();
  const view = useView();
  useEffect(() => {
    setView(viewFromRecord(route.query));
  }, [route]);
  const active: Tab["id"] = route.page === "scene" ? (sceneById(route.path)?.section ?? "templates") : route.page === "gallery" ? "gallery" : route.page;
  return (
    <div className="app" data-testid="app">
      <header className="app-header">
        <a className="brand" href="#/">
          RECAPP
        </a>
        <span className="app-name">playground</span>
        <nav className="app-tabs" aria-label="Sections">
          {TABS.map((tab) => (
            <a key={tab.id} href={formatHash(tab.route)} aria-current={active === tab.id}>
              {tab.label}
            </a>
          ))}
        </nav>
        <span className="spacer" />
        <GoTo />
        <Segmented
          label="Theme"
          value={view.scheme}
          choices={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          onChange={(scheme) => setView({ scheme })}
        />
        <Segmented
          label="Colours"
          value={view.skin}
          choices={[
            { value: "product", label: "Product", title: "The colours the product gives the library: its own paper, ink and orange accent" },
            { value: "library", label: "Library", title: "The library's own colours, with the pink accent" },
          ]}
          onChange={(skin) => setView({ skin })}
        />
        <Segmented
          label="Motion"
          value={view.motion}
          choices={[
            { value: "full", label: "Full" },
            { value: "reduced", label: "Reduced", title: "What a viewer sees who asked the system for less motion" },
          ]}
          onChange={(motion) => setView({ motion })}
        />
      </header>
      <ErrorBoundary resetKey={`${route.page}/${route.path}`}>
        {route.page === "animations" ? <AnimationsPage route={route} /> : route.page === "signs" ? <SignsPage route={route} /> : route.page === "gallery" ? <GalleryPage route={route} /> : <ScenePage route={route} />}
      </ErrorBoundary>
    </div>
  );
}
