# Data Models Agent

## Responsabilidad

Define la estructura de datos persistentes en MongoDB. Documenta esquemas, relaciones y propiedades de User, Room, Question, y Match.

## Ubicación

`src/models/` directory:
- `User.ts`
- `Room.ts`
- `Question.ts`
- `Match.ts`

---

## User Model

**Archivo**: `src/models/User.ts`

```typescript
interface IUser extends Document {
  email: string;           // unique, lowercase
  username: string;        // unique, 3-20 chars
  password: string;        // bcrypt hashed
  avatar: string;          // URL or default avatar
  elo: number;            // rating, default 1200
  createdAt: Date;        // auto set
}
```

### Índices

- `email`: unique
- `username`: unique
- `createdAt`: para queries de rango

### Usados en

- Login/Register
- Perfil de jugador
- Ranking global (sort by elo)

### Comportamiento

- Password nunca se devuelve en respuestas (excluded en serialización)
- ELO se inicializa en 1200 (puede cambiar con lógica de ranking)
- Avatar: default a URL de placeholder si no se proporciona

---

## Room Model

**Archivo**: `src/models/Room.ts`

```typescript
interface IRoomPlayer {
  userId: ObjectId;        // ref User
  username: string;        // snapshot en tiempo join
  score: number;          // acumula durante partida (0-1000*numQuestions)
  ready: boolean;         // toggle en lobby
  connected: boolean;     // tracking de reconexión
}

interface IRoomSettings {
  numQuestions: number;   // 10 default
  timePerQ: number;       // ms, 20000 (20s) default
}

type RoomStatus = 'lobby' | 'playing' | 'finished';

interface IRoom extends Document {
  code: string;           // unique, 6-char alphanumeric
  host: ObjectId;         // ref User, quien crea la sala
  players: IRoomPlayer[]; // array de jugadores
  categories: string[];   // ej: ["science", "history"]
  settings: IRoomSettings;
  status: RoomStatus;
  questionIds: ObjectId[]; // refs Question, pre-seleccionadas
  currentIndex: number;   // índice dentro de questionIds
  createdAt: Date;
}
```

### Índices

- `code`: unique
- `createdAt`: para limpiar salas viejas

### Status Transitions

```
lobby → (start_game) → playing → (endGame) → finished
```

- **lobby**: Esperando jugadores, toggle ready
- **playing**: Preguntas activas, calculo de scores
- **finished**: No se pueden joinear, se persiste Match

### Usados en

- Game Handler para orquestar partidas
- Matchmaking (buscar salas disponibles)
- Historial (filtrar por status = 'finished')

### Comportamiento

- `players`: Se agregan en join_room
- `score`: Se resetea en start_game
- `ready`: Se resetea en start_game
- `currentIndex`: Incrementa cada pregunta hasta `questionIds.length - 1`

---

## Question Model

**Archivo**: `src/models/Question.ts`

```typescript
interface IQuestion extends Document {
  text: string;           // "What is the capital of France?"
  options: string[];      // ["Paris", "Lyon", "Marseille", "Nice"]
  correctIndex: number;   // índice en options (0-3 típicamente)
  category: string;       // "geography", "science", etc.
  difficulty?: string;    // "easy", "medium", "hard" (opcional)
  source?: string;        // "opentdb", "custom" (para auditoría)
  createdAt: Date;
}
```

### Índices

- `category`: para queries por categoría (obligatorio en start_game)
- `difficulty`: si se usa en filtros avanzados

### Usados en

- start_game: Select random preguntas por `category`
- reveal: Obtener `correctIndex` para verificación
- Admin: CRUD de preguntas

### Comportamiento

- `options`: Orden no cambia después de creación
- `correctIndex`: Inmutable (auditar cambios)
- `category`: Case-sensitive (ej: "science" ≠ "Science")

### Populate de BD

Vía `opentdbImport` (servicio):
- Descarga de OpenTDB API
- Mapea difficulty → nuestra escala
- Inserta bulk

---

## Match Model

**Archivo**: `src/models/Match.ts`

```typescript
interface IMatchResult {
  userId: ObjectId;       // ref User
  username: string;       // snapshot
  score: number;         // puntuación final
  correct: number;       // count de respuestas correctas (TODO: track)
  rank: number;         // 1 = ganador, 2, 3, ...
}

interface IMatch extends Document {
  roomId: ObjectId;       // ref Room
  results: IMatchResult[];
  finishedAt: Date;
}
```

### Índices

- `roomId`: para query por sala
- `finishedAt`: para historial temporal

### Usados en

- Persistencia de resultados (cuando game_over)
- Historial de partidas por usuario
- Estadísticas globales (análisis)

### Behavior

- Creado solo en `endGame` (game Handler)
- `results` es ordenado por rank
- `correct` hoy siempre es 0 (TODO: mejorar tracking)
- Immutable después de creación

---

## Relaciones

```
User ─┐
      ├──→ Room.host
      │
      ├──→ Room.players[i].userId
      │
      └──→ Match.results[i].userId

Room ──→ Question[] (via questionIds)
 └──→ Match.roomId

Question (standalone, shared)

Match ──→ Room.roomId
```

### Cascade Behavior

- Si User se elimina: Rooms quedan huérfanas (no borran automático)
- Si Question se elimina: Rooms con esas questionIds = error en reveal
- Si Room se elimina: Match se queda sin referencia (orphan)

⚠️ **Nota**: No hay cascading deletes configurados. Considerar agregar.

---

## Data Validation

### User

- email: RFC 5322 (validado en auth.ts)
- password: min 6 chars, hashed antes de guardar
- username: 3-20 chars, alfanuméricos + _ -

### Room

- code: 6 chars, unique, generated
- numQuestions: 1-50 (validar en settings)
- timePerQ: 5000-120000 ms (5s-2m)
- players: min 2, max 6 (validar en settings)

### Question

- text: min 10 chars, max 500
- options: min 2, max 6 items
- correctIndex: 0 <= index < options.length
- category: no null/empty

### Match

- results: min 1 item
- ranks: 1, 2, 3, ... sin gaps

---

## Monitoreo de Integridad

| Anomalía                    | Detección                         | Acción                |
|---------------------------|-----------------------------------|-----------------------|
| Room.currentIndex > length  | reveal() en gameHandler          | Log error, safe fail  |
| Score negativo             | Impossible (calcScore min=0)     | N/A                   |
| Jugador dos veces          | Cheque en join_room               | Actualiza existente   |
| Question no encontrada     | reveal() busca por ID            | Emite error a clientes |
| Sala huérfana después host | Player tracking en gameHandler    | Otros pueden terminar |

---

## TODOs / Mejoras

- [ ] **Cascading deletes**: ON DELETE CASCADE para refs
- [ ] **Soft deletes**: Agregar `deletedAt` field
- [ ] **Match.correct tracking**: Guardar respuestas por pregunta
- [ ] **Room.maxPlayers**: Límite configurable
- [ ] **Versioning de schemas**: Migraciones automáticas
- [ ] **Índices compuestos**: Para queries complejas (user + category)

---

**Última actualización**: 2026-06-15
