import http from "http";
import { WebSocketServer } from "ws";

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Subway 3P Server is running!");
});

const wss = new WebSocketServer({ server });
const rooms = new Map();

wss.on("connection", (ws) => {
  ws.roomId = null;

  ws.on("message", (raw) => {
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (data.type === "join") {
      const roomId = String(data.room || "default");
      if (!rooms.has(roomId)) {
        rooms.set(roomId, new Set());
      }
      const room = rooms.get(roomId);

      if (room.size >= 3) {
        ws.send(JSON.stringify({ type: "full" }));
        return;
      }

      ws.roomId = roomId;
      ws.playerIndex = room.size;
      room.add(ws);

      ws.send(JSON.stringify({
        type: "joined",
        playerIndex: ws.playerIndex,
        players: room.size
      }));

      room.forEach((client) => {
        if (client !== ws && client.readyState === 1) {
          client.send(JSON.stringify({
            type: "player_joined",
            players: room.size
          }));
        }
      });
      return;
    }

    if (ws.roomId && rooms.has(ws.roomId)) {
      rooms.get(ws.roomId).forEach((client) => {
        if (client !== ws && client.readyState === 1) {
          client.send(JSON.stringify(data));
        }
      });
    }
  });

  ws.on("close", () => {
    if (ws.roomId && rooms.has(ws.roomId)) {
      const room = rooms.get(ws.roomId);
      room.delete(ws);
      room.forEach((client) => {
        if (client.readyState === 1) {
          client.send(JSON.stringify({
            type: "player_left",
            players: room.size
          }));
        }
      });
      if (room.size === 0) {
        rooms.delete(ws.roomId);
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
