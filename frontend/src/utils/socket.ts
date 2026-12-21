import { io, Socket } from "socket.io-client";

const getSocketUrl = (): string => {
  const api = import.meta.env.VITE_API_URL as string | undefined;
  if (api && api.trim().length > 0) {
    return api.replace(/\/api\/?$/, "").replace(/\/+$/, "");
  }
  return "http://localhost:5000";
};

export const createVisitorSocket = (visitorToken: string): Socket => {
  return io(getSocketUrl(), {
    path: "/socket.io",
    transports: ["websocket", "polling"],
    auth: { visitorToken },
    withCredentials: true,
  });
};