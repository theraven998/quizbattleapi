# Quiz Backend — Real-time Multiplayer Trivia API

Node.js + TypeScript + Express + MongoDB + Socket.IO

## Setup

```bash
# 1. Install deps
npm install

# 2. Copy env
cp .env.example .env
# Edit MONGO_URI / JWT_SECRET as needed

# 3. Start MongoDB (locally)
mongod --dbpath ./data/db

# 4. Seed questions (~42 Spanish trivia questions)
npm run seed

# 5. Dev server (hot reload)
npm run dev

# 6. Production build
npm run build && npm start
```

## REST API  (prefix: `/api`)

| Method | Path | Auth | Body | Response |
|--------|------|------|------|----------|
| POST | `/auth/register` | — | `{email,password,username}` | `{token,user}` |
| POST | `/auth/login` | — | `{email,password}` | `{token,user}` |
| GET | `/me` | JWT | — | `user` |
| GET | `/friends` | JWT | — | `[user]` |
| GET | `/friends/requests` | JWT | — | `[request]` |
| POST | `/friends/request` | JWT | `{username}` | `friendRequest` |
| POST | `/friends/respond` | JWT | `{requestId, accept:bool}` | `{ok}` |
| GET | `/categories` | — | — | `[{id,name,icon}]` |
| POST | `/rooms` | JWT | `{categories[], numQuestions?, timePerQ?}` | `{code,roomId}` |
| POST | `/rooms/join` | JWT | `{code}` | `{roomId}` |
| GET | `/matches` | JWT | — | `[match]` |

Auth header: `Authorization: Bearer <token>`

### Categories

| id | name | icon |
|----|------|------|
| `historia` | Historia | 🏛️ |
| `ciencia` | Ciencia y Naturaleza | 🔬 |
| `deportes` | Deportes | ⚽ |
| `geografia` | Geografía | 🌍 |
| `arte` | Arte y Literatura | 🎨 |
| `entretenimiento` | Entretenimiento | 🎬 |

---

## Socket.IO Contract

**Handshake auth:** `socket.handshake.auth.token = "<JWT>"`  
Connection rejected if token is invalid.

### Client → Server events

| Event | Payload | Description |
|-------|---------|-------------|
| `join_room` | `{code: string}` | Join a room by code |
| `toggle_ready` | — | Toggle ready state in lobby |
| `start_game` | — | Host starts game (requires ≥3 players) |
| `answer` | `{index: number, option: number}` | Submit answer for current question |

### Server → Client events

| Event | Payload | When |
|-------|---------|------|
| `room_state` | `{players, settings, status, hostId}` | After join/toggle_ready |
| `game_start` | `{totalQuestions, settings}` | Game begins |
| `question` | `{index, total, text, options[], deadline(ms epoch)}` | Each question |
| `answer_ack` | `{accepted: bool}` | After submitting answer |
| `reveal` | `{correctIndex, scores:[{userId,username,score,delta}]}` | After deadline or all answered |
| `game_over` | `{ranking:[{rank,userId,username,score}]}` | After last question |
| `player_left` | `{userId}` | Player disconnected |
| `error` | `{msg}` | Any server-side error |

### Game flow

1. Host creates room via REST → gets `code`
2. Players join via REST `/rooms/join` or directly via socket `join_room`
3. All players emit `toggle_ready`
4. Host emits `start_game` (≥3 players required)
5. Server picks N random questions from selected categories
6. Server emits `question` with a `deadline` timestamp
7. Players emit `answer` before deadline
8. After all answered OR deadline → server emits `reveal` with scores
9. 3s delay → next question (or `game_over`)
10. `game_over` persists a `Match` document

### Scoring

```
score = Math.round(1000 * (msRemaining / timePerQ))   // clamped >= 0
```
Incorrect or late answers score 0.

---

## Folder structure

```
src/
  config/db.ts           MongoDB connection
  models/
    User.ts              User + FriendRequest schemas
    Question.ts          Question schema
    Room.ts              Room schema
    Match.ts             Match schema
  routes/
    auth.ts              register / login / me
    friends.ts           friend requests & list
    questions.ts         categories endpoint
    rooms.ts             create / join room
    matches.ts           match history
  sockets/
    gameHandler.ts       Socket.IO game loop
  services/
    scoring.ts           Score calculation
    roomManager.ts       In-memory room state + timers
    opentdbImport.ts     OpenTDB stub (English, needs translation)
  middleware/
    auth.ts              JWT verify middleware
    error.ts             Centralized error handler
  seed/seed.ts           42 Spanish seed questions
  index.ts               Entry point
```
