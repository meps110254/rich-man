import express from "express";
import http from "http";
import path from "path";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

interface CarConfig {
  paint: string;
  wheelType: string;
  spoilerType: string;
  bodyStyle: string;
  engineLevel: number;
  weightLevel: number;
  gripLevel: number;
}

interface Player {
  id: string;
  name: string;
  carConfig: CarConfig;
  x: number;
  y: number;
  z: number;
  ry: number;
  speed: number;
  steering: number;
  lap: number;
  progress: number;
  bestTime: number;
  isReady: boolean;
  isMuted?: boolean;
  team?: string;
}

interface Room {
  id: string;
  trackId: string;
  state: 'lobby' | 'countdown' | 'racing' | 'finished';
  players: Record<string, Player>;
  startTime: number;
  countdownTimer?: number;
}

const app = express();
app.use(express.json());
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

const PORT = 3000;

// In-memory state for rooms
const rooms: Record<string, Room> = {};

// Handle HTTP upgrades to WebSocket
server.on("upgrade", (request, socket, head) => {
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit("connection", ws, request);
  });
});

// Broadcast helper for specific room
function broadcastToRoom(roomId: string, message: any, excludePlayerId?: string) {
  const room = rooms[roomId];
  if (!room) return;

  const payload = JSON.stringify(message);
  Object.keys(room.players).forEach((pId) => {
    if (pId === excludePlayerId) return;
    const clientWs = clients.get(pId);
    if (clientWs && clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(payload);
    }
  });
}

// Map player IDs to WebSocket connections
const clients = new Map<string, WebSocket>();
// Map WebSocket connections to their metadata (roomId, playerId)
const wsMetadata = new Map<WebSocket, { roomId: string; playerId: string }>();

wss.on("connection", (ws: WebSocket) => {
  const playerId = Math.random().toString(36).substring(2, 9);
  clients.set(playerId, ws);

  ws.on("message", (message: string) => {
    try {
      const data = JSON.parse(message);
      const { type, payload } = data;

      switch (type) {
        case "get-rooms": {
          const roomList = Object.values(rooms).map(r => ({
            id: r.id,
            trackId: r.trackId,
            state: r.state,
            playerCount: Object.keys(r.players).length
          }));
          ws.send(JSON.stringify({ type: "rooms-list", payload: roomList }));
          break;
        }

        case "join-room": {
          const { roomId, name, carConfig, trackId, team } = payload;
          
          // Clean up player's previous records if any
          const existing = wsMetadata.get(ws);
          if (existing) {
            leaveRoom(existing.roomId, existing.playerId);
          }

          if (!rooms[roomId]) {
            rooms[roomId] = {
              id: roomId,
              trackId: trackId || "neon-grid",
              state: 'lobby',
              players: {},
              startTime: 0
            };
          }

          const room = rooms[roomId];

          const newPlayer: Player = {
            id: playerId,
            name: name || `Racer ${playerId}`,
            carConfig: carConfig || { paint: "#ff3366", wheelType: "sport", spoilerType: "none", bodyStyle: "coupe", engineLevel: 1, weightLevel: 3, gripLevel: 3 },
            x: 0,
            y: 0.5,
            z: 0,
            ry: 0,
            speed: 0,
            steering: 0,
            lap: 1,
            progress: 0,
            bestTime: 0,
            isReady: false,
            isMuted: true,
            team: team || ""
          };

          room.players[playerId] = newPlayer;
          wsMetadata.set(ws, { roomId, playerId });

          // Reply self confirmation
          ws.send(JSON.stringify({
            type: "joined-successfully",
            payload: {
              playerId,
              roomState: {
                id: room.id,
                trackId: room.trackId,
                state: room.state,
                players: room.players
              }
            }
          }));

          // Notify others
          broadcastToRoom(roomId, {
            type: "player-joined",
            payload: newPlayer
          }, playerId);

          // Update general rooms list to all lobbies
          broadcastGlobalRoomsList();
          break;
        }

        case "ready-state": {
          const meta = wsMetadata.get(ws);
          if (!meta) return;

          const room = rooms[meta.roomId];
          if (!room) return;

          const player = room.players[meta.playerId];
          if (player) {
            player.isReady = payload.isReady;
            
            broadcastToRoom(meta.roomId, {
              type: "player-ready-updated",
              payload: { playerId: meta.playerId, isReady: player.isReady }
            });

            // Check if all players isReady and trigger start if lobby
            const allPlayers = Object.values(room.players);
            const allReady = allPlayers.length > 0 && allPlayers.every(p => p.isReady);
            if (allReady && room.state === 'lobby') {
              startRoomRaceCountdown(meta.roomId);
            }
          }
          break;
        }

        case "update-car-config": {
          const meta = wsMetadata.get(ws);
          if (!meta) return;

          const room = rooms[meta.roomId];
          if (!room) return;

          const player = room.players[meta.playerId];
          if (player) {
            player.carConfig = payload.carConfig;
            
            // Broadcast the updated config to everyone in the room
            broadcastToRoom(meta.roomId, {
              type: "player-car-updated",
              payload: { playerId: meta.playerId, carConfig: player.carConfig }
            });
          }
          break;
        }

        case "add-ai-bot": {
          const meta = wsMetadata.get(ws);
          if (!meta) return;

          const room = rooms[meta.roomId];
          if (!room || room.state !== 'lobby') return;

          const existingBotsCount = Object.keys(room.players).filter(id => id.startsWith("ai-bot-")).length;
          if (existingBotsCount >= 5) return;

          const botIndex = existingBotsCount + 1;
          const botId = `ai-bot-${Date.now()}-${botIndex}`;

          const aiNames = [
            "Auri (AI)", "Ally (AI)", "Sean (AI)", "Mark (AI)", "Apex (AI)", "Shift (AI)"
          ];
          const aiPaints = ["#ef4444", "#3b82f6", "#10b981", "#ec4899", "#f59e0b", "#8b5cf6"];
          const aiBodies = ["f1", "muscle", "coupe"] as const;
          const aiTeams = ["CPU", "INTEL", "NVIDIA", "AMD"];

          const botPlayer = {
            id: botId,
            name: aiNames[botIndex % aiNames.length],
            carConfig: {
              paint: aiPaints[botIndex % aiPaints.length],
              wheelType: botIndex % 2 === 0 ? "sport" : "retro",
              spoilerType: botIndex % 3 === 0 ? "super" : botIndex % 3 === 1 ? "sport" : "none",
              bodyStyle: aiBodies[botIndex % aiBodies.length],
              engineLevel: 2,
              weightLevel: 3,
              gripLevel: 3
            },
            x: 0,
            y: 0.5,
            z: 0,
            ry: 0,
            speed: 0,
            steering: 0,
            lap: 1,
            progress: 0,
            bestTime: 0,
            isReady: true,
            team: aiTeams[botIndex % aiTeams.length]
          };

          room.players[botId] = botPlayer as any;

          broadcastToRoom(meta.roomId, {
            type: "player-joined",
            payload: botPlayer
          });

          broadcastGlobalRoomsList();

          // Check if all players isReady and trigger start if lobby
          const allPlayers = Object.values(room.players);
          const allReady = allPlayers.length > 0 && allPlayers.every(p => p.isReady);
          if (allReady && room.state === 'lobby') {
            startRoomRaceCountdown(meta.roomId);
          }
          break;
        }

        case "remove-ai-bot": {
          const meta = wsMetadata.get(ws);
          if (!meta) return;

          const room = rooms[meta.roomId];
          if (!room || room.state !== 'lobby') return;

          const { botId } = payload;
          if (botId && botId.startsWith("ai-bot-") && room.players[botId]) {
            delete room.players[botId];

            broadcastToRoom(meta.roomId, {
              type: "player-left",
              payload: { playerId: botId }
            });

            broadcastGlobalRoomsList();

            // Check if all players isReady and trigger start if lobby after bot removal
            const allPlayers = Object.values(room.players);
            const allReady = allPlayers.length > 0 && allPlayers.every(p => p.isReady);
            if (allReady && room.state === 'lobby') {
              startRoomRaceCountdown(meta.roomId);
            }
          }
          break;
        }

        case "update-state": {
          const meta = wsMetadata.get(ws);
          if (!meta) return;

          const room = rooms[meta.roomId];
          if (!room || room.state === 'lobby') return;

          if (payload.id && payload.id.startsWith("ai-bot-")) {
            const bot = room.players[payload.id];
            if (bot) {
              bot.x = payload.x;
              bot.y = payload.y;
              bot.z = payload.z;
              bot.ry = payload.ry;
              bot.speed = payload.speed;
              bot.steering = payload.steering;
              bot.progress = payload.progress;
              bot.lap = payload.lap;

              // Broadcast the AI bot state update to other clients in the room
              broadcastToRoom(meta.roomId, {
                type: "player-state-update",
                payload: {
                  id: payload.id,
                  x: bot.x,
                  y: bot.y,
                  z: bot.z,
                  ry: bot.ry,
                  speed: bot.speed,
                  steering: bot.steering,
                  progress: bot.progress,
                  lap: bot.lap
                }
              }, meta.playerId); // Exclude the host who sent it
            }
          } else {
            const player = room.players[meta.playerId];
            if (player) {
              player.x = payload.x;
              player.y = payload.y;
              player.z = payload.z;
              player.ry = payload.ry;
              player.speed = payload.speed;
              player.steering = payload.steering;
              player.progress = payload.progress;
              player.lap = payload.lap;
              
              // Broadcast in real-time to other clients
              broadcastToRoom(meta.roomId, {
                type: "player-state-update",
                payload: {
                  id: meta.playerId,
                  x: player.x,
                  y: player.y,
                  z: player.z,
                  ry: player.ry,
                  speed: player.speed,
                  steering: player.steering,
                  progress: player.progress,
                  lap: player.lap
                }
              }, meta.playerId);
            }
          }
          break;
        }

        case "race-finished": {
          const meta = wsMetadata.get(ws);
          if (!meta) return;

          const room = rooms[meta.roomId];
          if (!room) return;

          const player = room.players[meta.playerId];
          if (player) {
            player.bestTime = payload.bestTime;
            
            broadcastToRoom(meta.roomId, {
              type: "player-finished",
              payload: {
                playerId: meta.playerId,
                bestTime: payload.bestTime,
                name: player.name
              }
            });

            // Check if everybody finished
            const playersList = Object.values(room.players);
            const finishedAll = playersList.every(p => p.bestTime > 0);
            if (finishedAll) {
              room.state = 'finished';
              broadcastToRoom(meta.roomId, {
                type: "race-over",
                payload: { players: room.players }
              });
              broadcastGlobalRoomsList();
            }
          }
          break;
        }

        case "chat-message": {
          const meta = wsMetadata.get(ws);
          if (!meta) return;

          const room = rooms[meta.roomId];
          if (!room) return;

          const player = room.players[meta.playerId];
          const senderName = player ? player.name : "Racer";

          broadcastToRoom(meta.roomId, {
            type: "chat-broadcast",
            payload: {
              senderId: meta.playerId,
              senderName,
              message: payload.message,
              time: Date.now()
            }
          });
          break;
        }

        case "leave": {
          const meta = wsMetadata.get(ws);
          if (meta) {
            leaveRoom(meta.roomId, meta.playerId);
            wsMetadata.delete(ws);
          }
          break;
        }

        case "webrtc-signal": {
          const { targetId, signal } = payload;
          const meta = wsMetadata.get(ws);
          if (!meta) return;

          const targetWs = clients.get(targetId);
          if (targetWs && targetWs.readyState === WebSocket.OPEN) {
            targetWs.send(JSON.stringify({
              type: "webrtc-signal",
              payload: {
                senderId: meta.playerId,
                signal
              }
            }));
          }
          break;
        }

        case "mic-status": {
          const meta = wsMetadata.get(ws);
          if (!meta) return;
          const room = rooms[meta.roomId];
          if (room && room.players[meta.playerId]) {
            room.players[meta.playerId].isMuted = payload.isMuted;
          }
          broadcastToRoom(meta.roomId, {
            type: "mic-status-updated",
            payload: {
              playerId: meta.playerId,
              isMuted: payload.isMuted
            }
          }, meta.playerId);
          break;
        }
      }
    } catch (e) {
      console.error("Error processing websocket message", e);
    }
  });

  ws.on("close", () => {
    clients.delete(playerId);
    const meta = wsMetadata.get(ws);
    if (meta) {
      leaveRoom(meta.roomId, meta.playerId);
      wsMetadata.delete(ws);
    }
  });
});

function leaveRoom(roomId: string, pId: string) {
  const room = rooms[roomId];
  if (!room) return;

  delete room.players[pId];
  
  // Notify others about player leaving
  broadcastToRoom(roomId, {
    type: "player-left",
    payload: { playerId: pId }
  });

  // Clean room up if empty
  if (Object.keys(room.players).length === 0) {
    delete rooms[roomId];
  } else {
    // If we're down to empty or remaining players, update ready states check
    if (room.state === 'lobby') {
      const allPlayers = Object.values(room.players);
      const allReady = allPlayers.length > 0 && allPlayers.every(p => p.isReady);
      if (allReady) {
        startRoomRaceCountdown(roomId);
      }
    }
  }

  broadcastGlobalRoomsList();
}

function startRoomRaceCountdown(roomId: string) {
  const room = rooms[roomId];
  if (!room || room.state !== 'lobby') return;

  room.state = 'countdown';
  broadcastToRoom(roomId, {
    type: "countdown-start",
    payload: { duration: 5 } // 5 seconds countdown
  });

  broadcastGlobalRoomsList();

  setTimeout(() => {
    const verifiedRoom = rooms[roomId];
    if (!verifiedRoom || verifiedRoom.state !== 'countdown') return;

    verifiedRoom.state = 'racing';
    verifiedRoom.startTime = Date.now();
    
    broadcastToRoom(roomId, {
      type: "race-start",
      payload: { startTime: verifiedRoom.startTime }
    });
    
    broadcastGlobalRoomsList();
  }, 5000);
}

function broadcastGlobalRoomsList() {
  const payload = Object.values(rooms).map(r => ({
    id: r.id,
    trackId: r.trackId,
    state: r.state,
    playerCount: Object.keys(r.players).length
  }));

  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      // Send rooms state update for lobbies
      client.send(JSON.stringify({ type: "rooms-list", payload }));
    }
  });
}

// Health check API
app.get("/api/health", (req, res) => {
  res.json({ status: "healthy", online_players: clients.size, active_rooms: Object.keys(rooms).length });
});

// Initialize Gemini safely, checking if API key exists
const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = geminiApiKey ? new GoogleGenAI({
  apiKey: geminiApiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
}) : null;

// Translation Cache to prevent redundant API calls
const translationCache = new Map<string, any>();

// Helper to robustly clean and parse JSON responses from Gemini
function cleanAndParseJSON(text: string): any {
  let cleaned = text.trim();
  
  // Strip starting ```json or ``` if present
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "");
  }
  
  // Strip ending ``` if present
  if (cleaned.endsWith("```")) {
    cleaned = cleaned.replace(/\s*```$/, "");
  }
  
  cleaned = cleaned.trim();
  
  try {
    return JSON.parse(cleaned);
  } catch (err) {
    console.warn("Direct JSON parsing failed, attempting regex extraction of JSON block...", err);
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]);
    }
    throw err;
  }
}

// Dynamic Translation Endpoint
app.post("/api/translate", async (req, res) => {
  const { lang, source, existing } = req.body;
  
  if (!lang || !source) {
    return res.status(400).json({ error: "Missing 'lang' or 'source' data in request body." });
  }

  // Serve from memory cache if already translated
  if (translationCache.has(lang)) {
    return res.json({ success: true, translation: translationCache.get(lang) });
  }

  // Fallback if no Gemini API Key is configured
  if (!ai) {
    console.warn("GEMINI_API_KEY is missing on the server. Falling back to English source.");
    return res.json({ success: true, translation: { ...source, ...existing } });
  }

  try {
    const languageNames: Record<string, string> = {
      "vi": "Vietnamese", "th": "Thai", "ms": "Malay", "ta": "Tamil", "fil": "Filipino",
      "it": "Italian", "nl": "Dutch", "pt": "Portuguese", "mi": "Maori", "af": "Afrikaans",
      "ar": "Arabic", "fa": "Persian", "tr": "Turkish", "he": "Hebrew", "ku": "Kurdish",
      "ru": "Russian", "pl": "Polish", "uk": "Ukrainian", "ro": "Romanian", "cs": "Czech",
      "hu": "Hungarian", "sv": "Swedish", "no": "Norwegian", "fi": "Finnish", "da": "Danish",
      "el": "Greek", "ga": "Irish", "bg": "Bulgarian", "hr": "Croatian", "lt": "Lithuanian",
      "lv": "Latvian", "et": "Estonian", "sk": "Slovak", "sl": "Slovenian", "mt": "Maltese",
      "is": "Icelandic", "fr": "French", "ko": "Korean", "es": "Spanish", "de": "German"
    };

    const targetLangName = languageNames[lang] || lang;
    console.log(`Starting dynamic Gemini translation for language: ${targetLangName} (${lang})...`);

    const prompt = `You are localizing a game into ${targetLangName} (locale code: ${lang}).
Translate the following English key-value pairs (game interface translations).

We already have some existing high-quality translations for some keys. Please PRESERVE and USE these existing translations exactly as they are, and only translate the remaining keys that are not present in the existing translations or are empty. This ensures high-quality localization.

Existing translations to PRESERVE:
${JSON.stringify(existing || {})}

English source keys to translate:
${JSON.stringify(source)}

CRITICAL RULES:
1. Preserve all placeholders enclosed in curly braces like {lap}, {time}, {name}, {passer}, {passed} exactly as they are without modifying the text inside or the braces.
2. Maintain the exact same JSON keys in the output.
3. Translate only the string values.
4. Output ONLY valid, raw, minified JSON matching the exact keys of the English source. Do not wrap with markdown backticks, explanations, or any extra text.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.1,
        systemInstruction: "You are a professional JSON-only game localization server. You translate the input English JSON text values into the target language. Your output MUST be 100% valid, parsed, and raw minified JSON containing the exact same keys as the input, with the values translated. Do not include any markdown backticks (such as ```json), warnings, notes, or extra characters."
      },
    });

    const text = response.text?.trim() || "";
    const translated = cleanAndParseJSON(text);

    // Merge translated keys, prioritizing the handcrafted existing keys to prevent regression
    const merged = { ...translated, ...(existing || {}) };

    // Cache the successful translation
    translationCache.set(lang, merged);
    console.log(`Successfully translated and cached locale: ${lang}`);

    return res.json({ success: true, translation: merged });
  } catch (error) {
    console.error(`Gemini Translation Error for ${lang}:`, error);
    // Graceful fallback to the source translation merged with any existing keys
    return res.json({ success: true, translation: { ...source, ...(existing || {}) } });
  }
});

// Configure Vite or Static Asset delivery
async function setupExpressRouting() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Setting up Vite Development Middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Serving Production Static Builds...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
}

setupExpressRouting().then(() => {
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
});
