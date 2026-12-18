// Singleton Socket.IO client; randomizationFactor spreads reconnects after network blips.
import { io } from "socket.io-client";
import { SERVER_URL } from "../config/constants";

export const socket = io(SERVER_URL, {
  autoConnect: false,
  transports: ["websocket"],
  reconnection: true,
  reconnectionDelay: 500,
  reconnectionDelayMax: 5000,
  randomizationFactor: 0.8,
});
