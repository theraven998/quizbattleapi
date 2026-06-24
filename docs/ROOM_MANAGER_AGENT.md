# Room Manager Agent

## Responsabilidad

Gestiona el estado en-memoria de cada sala de juego durante una partida. Mantiene contadores, deadlines, respuestas y temporizadores sin persistencia a base de datos. Proporciona API limpia para lectura/escritura del estado sin bloqueos.

## Ubicación

`src/services/roomManager.ts`

## Lógica Principal

### Estado Almacenado

Por cada sala activa (key: `roomCode`):

```typescript
interface RoomState {
  timer: ReturnType<typeof setTimeout> | null;
  answers: Map<string, { optionIndex: number; msRemaining: number }>;
  deadline: number;  // epoch ms
}
```

**Invariantes:**
- Un único estado por room code
- Timer solo uno activo a la vez (se reemplaza con `setRoomTimer`)
- Answers se resetean cada pregunta
- Deadline válido mientras `Date.now() <= deadline`

### API Pública

#### `getRoomState(code: string): RoomState | undefined`

Lectura: devuelve referencia al estado actual.

```typescript
const state = getRoomState('ABC123');
if (state) {
  const responses = state.answers.size;
}
```

#### `initRoomState(code: string): RoomState`

Inicializar nueva sala. Llamado en `start_game`.

```typescript
const state = initRoomState('ABC123');
// { timer: null, answers: new Map(), deadline: 0 }
```

#### `clearRoomState(code: string): void`

Destruir estado. Llamado al terminar partida. Limpia automáticamente timer.

```typescript
clearRoomState('ABC123');  // Borra del Map, clearTimeout si existe
```

#### `setRoomTimer(code: string, cb: () => void, ms: number): void`

Establece timeout. Reemplaza timer anterior si existe (evita múltiples timers).

```typescript
setRoomTimer('ABC123', async () => {
  await revealAndAdvance(io, code);
}, 20000);
```

**Comportamiento:**
- Si `state` no existe, no-op
- Si existe timer anterior, lo cancela con `clearTimeout`
- Asigna nuevo timeout
- Callback ejecuta después de `ms`

#### `clearRoomTimer(code: string): void`

Cancela timer activo sin destruir estado.

```typescript
clearRoomTimer('ABC123');  // clearTimeout, pero roomState persiste
```

**Uso**: Cuando todos responden antes del deadline (avance inmediato).

### Generación de Códigos de Sala

#### `generateRoomCode(): Promise<string>`

Genera código único alfanumérico de 6 caracteres.

```typescript
const code = await generateRoomCode();  // ej: 'AB3K9M'
```

**Algoriteto:**
1. Caracteres válidos: `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sin I, O, 0, 1 para evitar confusión)
2. Loop: genera 6 chars random
3. Consulta DB para verificar unicidad
4. Si existe, reintenta (máx 100 intentos antes de error teórico)

**Propiedades:**
- Case-insensitive (siempre mayúsculas)
- Colisión muy baja: 33^6 ≈ 1.3M combinaciones
- Blocklist: I, O, 0, 1 (confusión visual)

## Ciclo de Vida

```
start_game
    ↓
initRoomState(code)
    ↓
[Partida activa]
    → setRoomTimer() x N (cada pregunta + transiciones)
    → getRoomState() para leer answers
    → estado.answers.set/get() directo
    ↓
endGame
    ↓
clearRoomState(code)  ← Destruye + limpia timer
```

## Consideraciones de Seguridad

- **No persistente**: Pérdida en crash/reload de servidor
  - *Mitigación*: Salvar Match al terminar (DB)
  - *TODO*: Backup de RoomState cada 5s si en playing

- **No encriptado**: En memoria plana
  - *Mitigación*: Ejecuta en proceso privado (no compartido)
  - *OK para MVP*

- **Acceso sin auth**: Functions públicas
  - *Mitigación*: Game Handler valida userId antes de usar
  - *No problema*: La sala autentica el socket, no el manager

## Rendimiento

- **Operaciones**: O(1) para todo (Map, clearTimeout)
- **Memoria**: ~500B por sala activa
- **Escalabilidad**: Con 1000 salas = ~500KB RAM (trivial)

Si servidor maneja 10K+ salas simultáneas → considerar persistent store (Redis).

## Integración con Game Handler

```
gameHandler → generateRoomCode()        [crear sala]
gameHandler → initRoomState(code)       [iniciar partida]
gameHandler → getRoomState(code)        [leer respuestas]
gameHandler → setRoomTimer(...)         [timeout entre preguntas]
gameHandler → clearRoomTimer(...)       [si todos responden antes]
gameHandler → clearRoomState(code)      [terminar partida]
```

## Casos Edge

| Caso                            | Manejo                                       |
|------------------------------|---------------------------------------------|
| `getRoomState()` antes de `initRoomState()` | Devuelve `undefined`, no error           |
| `setRoomTimer()` sin state existente | No-op (silent)                         |
| `clearRoomState()` múltiples veces | Idempotent (safe)                      |
| Timer expires pero room ya finished | Game Handler chequea status antes      |
| Código duplicado en generación | Loop reintenta, muy raro (< 10^-5 prob) |

## TODOs / Mejoras

- [ ] Persistencia de RoomState en Redis (para HA)
- [ ] Métricas: contar salas activas, duración promedio
- [ ] Cleanup automático de estados huérfanos (timeout global)
- [ ] Pool de códigos pre-generados (mejor perf en picos)

---

**Última actualización**: 2026-06-15
