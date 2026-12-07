import { SeenStore } from "./seen/seen-store.ts";
import { lazy, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
// The prototype's fonts, bundled with the page (latin only), so nothing loads from the internet.
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/outfit/latin-600.css";
import "./styles.css";
import { canDraw3D, isNarrow, watchReducedMotion } from "./device/capabilities.ts";
import { KeyStore } from "./key/key-store.ts";
import { CeoLookStore } from "./look/ceo-look-store.ts";
import { browserSocket, liveUrl } from "./live/browser-socket.ts";
import { OfficeConnection } from "./live/office-connection.ts";
import { lifeClock, lifeSeed, seededRandom } from "./office-model/index.ts";
import { createLifeStore, meetTeam, startLifeClock, tickLife } from "./store/life-store.ts";
import { createOfficeStore } from "./store/office-store.ts";

// Composition root: the only place that touches the real browser. Everything it wires is tested on its own.
const root = document.getElementById("root");
if (root === null) throw new Error("The page is missing its #root element.");

// Some browsers throw just for reading localStorage when site data is blocked; fall back to "not stored".
function browserStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  }
}

const keys = new KeyStore({
  location: window.location,
  replaceUrl: (url) => {
    window.history.replaceState(null, "", url);
  },
  storage: browserStorage(),
});
const looks = new CeoLookStore({ storage: browserStorage() });
const replies = new SeenStore({ storage: browserStorage() });
const store = createOfficeStore({
  ceoLook: looks.read(),
  seen: replies.read(),
  saveSeen: (seen) => {
    replies.save(seen);
  },
  saveCeoLook: (look) => {
    looks.save(look);
  },
});
// Loaded only when the browser can draw 3D, so the panels appear first and three.js loads after.
const Room = lazy(() => import("./scene/OfficeScene.tsx"));
const connection = new OfficeConnection({
  url: liveUrl(window.location),
  keys,
  open: browserSocket(WebSocket),
  schedule: (run, ms) => {
    const timer = window.setTimeout(run, ms);
    return () => {
      window.clearTimeout(timer);
    };
  },
  random: Math.random,
  onEvent: (event) => {
    store.getState().apply(event);
  },
});
connection.start();

// Office life: seeded with the page-load time, so each visit plays out differently (a `?life-seed=7` in the
// address fixes the day for screenshots and browser tests, and `?life-time=10:00` the time of day). Ticked once a
// second; it reads status from the store but never writes it, sends nothing and costs no tokens.
const life = createLifeStore({
  random: seededRandom(lifeSeed(window.location.search, Date.now())),
  now: lifeClock(window.location.search, Date.now),
});
// Everyone joins life as soon as the office sends the team, not at the first tick (see `meetTeam`).
meetTeam(store.getState(), life);
store.subscribe((state) => {
  meetTeam(state, life);
});
startLifeClock({
  every: (run, ms) => {
    const timer = window.setInterval(run, ms);
    return () => {
      window.clearInterval(timer);
    };
  },
  now: Date.now,
  tick: (seconds) => {
    // With the fun budget on, a new café chat asks the office for model-written lines (written lines otherwise).
    tickLife(store.getState(), life, seconds, (ask) => connection.banter(ask));
  },
});

watchReducedMotion(window.matchMedia.bind(window), (reduced) => {
  store.getState().setReducedMotion(reduced);
});

createRoot(root).render(
  <StrictMode>
    <App
      store={store}
      has3D={canDraw3D(() => document.createElement("canvas"))}
      Room={Room}
      narrow={isNarrow(window.matchMedia.bind(window))}
      life={life}
      onAnswer={(id, behavior, always) => {
        connection.answer(id, behavior, always);
      }}
      onModelAction={(action, agentId, model) => {
        connection.modelAction(action, agentId, model);
      }}
    />
  </StrictMode>,
);
