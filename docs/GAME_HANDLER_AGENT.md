# Game Handler Agent

## Responsabilidad

Orquesta el flujo completo de una partida en tiempo real usando WebSockets. Coordina la transición de estados (lobby → playing → finished), gestiona respuestas de jugadores, calcula puntuaciones y emite eventos sincronizados a todos los clientes.

## Ubicación

`src/sockets/gameHandler.ts`

## Lógica Principal

### Flujo de Estados

```
┌─────────────────────────────────────────────────┐
│ join_room                                       │
│ └─> Verifica existencia de sala                 │
│ └─> Agrega socket a socket.io room              │
│ └─> Marca jugador como conectado                │
│ └─> Emite room_state a todos                    │
└─────────────────────────────────────────────────┘
                       ↓
┌─────────────────────────────────────────────────┐
│ LOBBY STATE (room.status = 'lobby')             │
│ ├─ toggle_ready: marca jugador ready/not ready  │
│ ├─ Emite room_state cada cambio                 │
│ └─ Requiere 3+ jugadores para start_game        │
└─────────────────────────────────────────────────┘
                       ↓
┌─────────────────────────────────────────────────┐
│ start_game                                      │
│ ├─ Solo el host puede iniciar                   │
│ ├─ Selecciona N preguntas random por categoría  │
│ ├─ Resetea scores                               │
│ ├─ room.status = 'playing'                      │
│ └─ Emite game_start + primera pregunta          │
└─────────────────────────────────────────────────┘
                       ↓
┌─────────────────────────────────────────────────┐
│ PLAYING STATE (room.status = 'playing')         │
│ ├─ Pregunta activa por (timePerQ) ms            │
│ ├─ answer: recibe respuesta con tiempo          │
│ │  └─ Calcula score con calcScore(msRemaining)  │
│ │  └─ Almacena en RoomState.answers             │
│ ├─ Si todos responden → reveal + advance        │
│ ├─ Si time out → reveal + advance               │
│ └─ Repite hasta última pregunta                 │
└─────────────────────────────────────────────────┘
                       ↓
┌─────────────────────────────────────────────────┐
│ FINISHED STATE (room.status = 'finished')       │
│ ├─ Calcula ranking final                        │
│ ├─ Emite game_over con ranking                  │
│ ├─ Persiste Match en DB                         │
│ └─ Limpia RoomState (memoria)                   │
└─────────────────────────────────────────────────┘
```

### Validaciones Críticas

- **Token JWT**: Verificado en middleware socket.io
- **Room existence**: Debe existir y no estar finished
- **Player count**: Mín 3 jugadores para start
- **Answer deadline**: Rechaza respuestas fuera de plazo
- **Single answer per player**: No permite re-responder misma pregunta
- **Host-only actions**: Solo el host inicia juego

## Eventos Socket

### Cliente → Servidor

| Evento       | Parámetros                      | Validaciones                                    |
|------------|-------------------------------|-----------------------------------------------|
| `join_room` | `{ code: string }`              | Room debe existir, status ≠ 'finished'        |
| `toggle_ready` | (sin parámetros)                | Status debe ser 'lobby', jugador debe existir   |
| `start_game` | (sin parámetros)                | Host check, 3+ jugadores, status = 'lobby'     |
| `answer`   | `{ index, option }`            | Antes de deadline, no re-respuestas            |
| `disconnect` | (automático)                    | Marca jugador como disconnected                |

### Servidor → Cliente

| Evento         | Payload                                         | Cuándo                                 |
|-------------|-----------------------------------------------|--------------------------------------|
| `room_state` | `{ players[], settings, status, hostId }`   | Cambios en lobby (join, ready, etc)  |
| `game_start` | `{ totalQuestions, settings }`                | Inicia partida                       |
| `question`  | `{ index, total, text, options[], deadline }` | Cada nueva pregunta                  |
| `answer_ack` | `{ accepted: boolean }`                       | Respuesta a cada answer              |
| `reveal`    | `{ correctIndex, scores[] }`                 | Después de deadline (correcta+delta) |
| `game_over` | `{ ranking[] }`                              | Partida terminada                    |
| `player_left` | `{ userId }`                                | Desconexión en lobby                 |
| `error`     | `{ msg: string }`                           | Errores de validación                |

## Estado Interno (RoomState)

Almacenado en memoria (no persistente) por código de sala:

```typescript
interface RoomState {
  timer: ReturnType<typeof setTimeout> | null;  // Timeout activo
  answers: Map<userId, { optionIndex, msRemaining }>;  // Respuestas ronda actual
  deadline: number; // epoch ms para verificación local
}
```

**Ciclo de vida:**
- Inicializado en `start_game`
- Limpiado por pregunta en `sendQuestion()`
- Destruido en `endGame()`
- Preservado si hay desconexión en playing (jugadores pueden reconectarse)

## Cálculo de Puntuación

Usa función `calcScore(msRemaining, timePerQ)`:

```
score = max(0, round(1000 * (msRemaining / timePerQ)))
```

- **Máximo**: 1000 puntos (respuesta instantánea)
- **Mínimo**: 0 puntos (respuesta incorrecta o muy tarde)
- Se suma al `player.score` en tiempo real

## Temporizadores

- **Por pregunta**: `timePerQ` ms (default 20s)
- **Entre preguntas**: 3s (reveal → siguiente)
- **Al terminar**: 3s espera antes de `endGame()`

## Persistencia

### Match Document

Creado al finalizar:

```typescript
{
  roomId: Room._id,
  results: [
    { userId, username, score, correct: 0, rank }
  ],
  finishedAt: Date
}
```

**TODO**: Campo `correct` siempre es 0. Mejorar con tracking por pregunta.

## Casos Edge y Limitaciones

| Caso                          | Comportamiento Actual                         | Mejora Pendiente                    |
|----------------------------|---------------------------------------------|----------------------------------|
| Jugador se desconecta en lobby | Marcado disconnected, puede reconectarse      | OK                                |
| Jugador se desconecta en playing | Sigue siendo contado en answers (si responde) | OK                                |
| Socket error durante answer | answer_ack: false (silencioso)               | Logs más detallados              |
| Todas preguntas misma categoría | Requiere suficientes Q en DB                | Validar en start_game            |
| Re-conexión con mismo socket | Socket.io maneja automáticamente            | OK                                |

## Dependencias

- `socket.io`: Transporte real-time
- `jsonwebtoken`: Autenticación
- `Room`, `Question`, `Match`: Modelos MongoDB
- `roomManager`: Estado en memoria
- `scoring`: Cálculo de puntos

---

**Última actualización**: 2026-06-15
