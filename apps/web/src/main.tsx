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
import { ProjectFilterStore } from "./filter/project-filter-store.ts";
import { browserSocket, liveUrl } from "./live/browser-socket.ts";
import { OfficeConnection } from "./live/office-connection.ts";
import { createLifeStore, showLifeFrom } from "./store/life-store.ts";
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
const shown = new ProjectFilterStore({ storage: browserStorage() });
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
// Office life runs in the office, so a refresh, a second tab and the next start all show the same day. This window
// only draws the office's latest second and sends your walks; it costs no tokens and asks for no lines.
const life = createLifeStore({ walk: (to) => connection.walk(to) });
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
    showLifeFrom(event, life);
  },
});
connection.start();

watchReducedMotion(window.matchMedia.bind(window), (reduced) => {
  store.getState().setReducedMotion(reduced);
});

const page = createRoot(root);
/** Draws the window; again once the office icon's drawing has loaded, so the tab can badge it. */
const show = (iconSvg?: string) => {
  page.render(
    <StrictMode>
      <App
        store={store}
        has3D={canDraw3D(() => document.createElement("canvas"))}
        Room={Room}
        narrow={isNarrow(window.matchMedia.bind(window))}
        life={life}
        shownProjects={shown.read()}
        knownProjects={shown.readKnown()}
        onShownProjects={(projects, known) => {
          shown.save(projects, known);
        }}
        onAnswer={(id, behavior, allowFor) => {
          connection.answer(id, behavior, allowFor);
        }}
        onModelAction={(request) => {
          connection.modelAction(request);
        }}
        onAlerts={(alerts) => {
          connection.setAlerts(alerts);
        }}
        onApproveFeature={(project, feature, stage) => {
          connection.approveFeature(project, feature, stage);
        }}
        onNameFeature={(agentId, name) => {
          connection.nameFeature(agentId, name);
        }}
        onAddEnvironment={(name) => {
          connection.addEnvironment(name);
        }}
        onChooseRole={(sessionId, role) => {
          connection.chooseRole(sessionId, role);
        }}
        onOpenLibraryAgent={(slug) => {
          connection.openLibraryAgent(slug);
        }}
        onLibraryEdit={{
          save: (slug, draft) => {
            connection.saveLibraryAgent(slug, draft);
          },
          create: (draft) => {
            connection.createLibraryAgent(draft);
          },
          reset: (slug) => {
            connection.resetLibraryAgent(slug);
          },
          history: (slug) => {
            connection.requestLibraryHistory(slug);
          },
          address: (replace) => {
            connection.requestLibraryAddress(replace);
          },
          restore: (slug, version, shipped) => {
            connection.restoreLibraryVersion(slug, version, shipped);
          },
        }}
        onRenameProject={(project, name) => {
          connection.renameProject(project, name);
        }}
        onShowProjectUnder={(project, target) => {
          connection.showProjectUnder(project, target);
        }}
        onSetProjectHidden={(project, hidden) => {
          connection.setProjectHidden(project, hidden);
        }}
        onReleasePress={(press) => {
          connection.pressRelease(press);
        }}
        onHireAction={(agentId, action) => connection.sendHireAction(agentId, action)}
        localFunActions={{
          change: (change) => {
            connection.changeLocalFun(change);
          },
          check: () => {
            connection.checkLocalFun();
          },
        }}
        freeTimeActions={{
          answerRequest: (id, choice) => {
            connection.answerRequest(id, choice);
          },
          clearDiary: (agent) => {
            connection.clearDiary(agent);
          },
        }}
        officeCodeActions={{
          reveal: async () => connection.revealCode(),
          setApproval: (on) => {
            connection.setJoinApproval(on);
          },
          answer: (id, answer) => {
            connection.answerJoin(id, answer);
          },
          make: (what) => {
            connection.makeCode(what);
          },
        }}
        {...(iconSvg !== undefined ? { iconSvg } : {})}
      />
    </StrictMode>,
  );
};
show();
// The office's own icon, from this page's own address (needs no key and shows nothing about your work).
void fetch("/favicon.svg")
  .then(async (response) => (response.ok ? response.text() : undefined))
  .then((svg) => {
    if (svg !== undefined) show(svg);
  })
  .catch(() => undefined);
