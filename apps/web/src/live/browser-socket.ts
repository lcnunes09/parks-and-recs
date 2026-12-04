import type { OpenSocket } from "./office-connection.ts";

/** The office's live address on the same host and port that served the page. */
export function liveUrl(location: { readonly protocol: string; readonly host: string }): string {
  return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/live`;
}

/** Adapts the browser's WebSocket to the small Socket shape OfficeConnection depends on. */
export function browserSocket(WebSocketClass: typeof WebSocket): OpenSocket {
  return (url, handlers) => {
    const socket = new WebSocketClass(url);
    socket.addEventListener("open", () => {
      handlers.onOpen();
    });
    socket.addEventListener("message", (event: MessageEvent<unknown>) => {
      if (typeof event.data === "string") handlers.onMessage(event.data);
    });
    socket.addEventListener("close", (event: CloseEvent) => {
      handlers.onClose(event.code);
    });
    return {
      send: (text) => {
        socket.send(text);
      },
      close: () => {
        socket.close();
      },
    };
  };
}
