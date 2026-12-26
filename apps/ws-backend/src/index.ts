import { startServer } from "./server";

const port = Number(process.env.PORT ?? 8080);
const server = startServer(port);

server.on("listening", () => {
  console.log(`WebSocket server is running on ws://localhost:${port}`);
});
server.on("error", (error) => {
  console.error("Could not run the server:", error.message);
  process.exit(1);
});
