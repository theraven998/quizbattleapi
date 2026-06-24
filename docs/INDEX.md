# Índice de Documentación — Sistema de Quiz Multiplayer

Documentación completa de agentes, servicios y lógicas del backend.

## 📋 Documentación por Agente

### Core Game Logic

1. **[GAME_HANDLER_AGENT.md](./GAME_HANDLER_AGENT.md)**
   - Orquestación de partidas en tiempo real
   - Eventos socket.io (join, answer, start, etc)
   - Flujos de estado (lobby → playing → finished)
   - Temporizadores y timings

2. **[ROOM_MANAGER_AGENT.md](./ROOM_MANAGER_AGENT.md)**
   - Gestión de estado en-memoria por sala
   - API de RoomState (init, get, clear, setTimer)
   - Generación de códigos únicos
   - Ciclo de vida y cleanup

3. **[SCORING_AGENT.md](./SCORING_AGENT.md)**
   - Cálculo de puntuación por respuesta
   - Fórmula: `score = max(0, round(1000 × msRemaining/msTotal))`
   - Integración con game handler
   - Modelos de puntuación

### Infrastructure

4. **[AUTH_AGENT.md](./AUTH_AGENT.md)**
   - Registro e login
   - Generación y validación de JWT
   - Socket.io authentication middleware
   - Validación con Zod schemas
   - Seguridad (bcrypt, token expiry)

5. **[MODELS_AGENT.md](./MODELS_AGENT.md)**
   - Estructuras MongoDB (User, Room, Question, Match)
   - Esquemas e índices
   - Relaciones entre modelos
   - Validación de datos

---

## 🚀 Quick Navigation

### Por Componente

- **Socket.io Events** → GAME_HANDLER_AGENT.md → "Eventos Socket"
- **Puntuación** → SCORING_AGENT.md
- **Estado en-memoria** → ROOM_MANAGER_AGENT.md
- **JWT/Tokens** → AUTH_AGENT.md → "Token Generation"
- **Modelos BD** → MODELS_AGENT.md

### Por Flujo

- **Crear/Joinear sala** → GAME_HANDLER_AGENT.md → "join_room"
- **Iniciar partida** → GAME_HANDLER_AGENT.md → "start_game" + ROOM_MANAGER_AGENT.md
- **Responder pregunta** → GAME_HANDLER_AGENT.md → "answer" + SCORING_AGENT.md
- **Terminar partida** → GAME_HANDLER_AGENT.md → "endGame" + MODELS_AGENT.md → Match

---

## 📝 Convenciones

### Links Internos

- Referencia a archivo: `src/path/to/file.ts`
- Referencia a sección: `→ Nombre Sección`
- Referencia a otro doc: `[OTRO_AGENT.md](./OTRO_AGENT.md)`

### Tablas de Referencia

Cada agent incluye una o más de:
- **Eventos**: Qué escucha/emite
- **Endpoints**: Rutas HTTP
- **Validaciones**: Chequeos críticos
- **Casos Edge**: Comportamientos especiales
- **TODOs**: Mejoras pendientes

### Niveles de Severidad

En tablas de errores/validaciones:
- ✓ Implementado/Seguro
- ⚠️ Parcial o con riesgos
- ✗ No implementado/Riesgo
- 🔴 Crítico
- 🟡 Importante
- 🟢 Nice-to-have

---

## 🔄 Proceso de Actualización

**Antes de hacer cambios:**

1. Lee documentación relevante (`docs/*.md`)
2. Identifica qué cambia
3. **Actualiza** la doc ANTES o JUNTO con el código
4. Marca cambios con fecha/razón

**Estructura de cambio en docs:**

```markdown
## Cambios Recientes

- **2026-06-15**: Descripción del cambio (PR #XXX)
  - Línea que cambió
  - Por qué (limitación anterior, feature, etc)
```

**Ejemplo:**

```markdown
# SCORING_AGENT.md

## Cambios Recientes

- **2026-06-15**: Agregado multiplicador por dificultad (PR #42)
  - Preguntas 'hard' ahora valen ×1.5
  - Evita que todas las preguntas valgan lo mismo
```

---

## 🎯 Fuente de Verdad

Esta documentación es **fuente de verdad** para el comportamiento del sistema.

**Código vs Docs**: Si divergen, la doc es correcta (código tiene bug).

**Cambios necesitan:**
- [ ] Actualizar doc
- [ ] Cambiar código
- [ ] Pasar tests
- [ ] PR review

---

## 📂 Estructura de Directorios

```
quiz-backend/
├── DOCUMENTATION_POLICY.md       ← Política general
├── docs/                         ← Toda la documentación
│   ├── INDEX.md                 ← Este archivo
│   ├── GAME_HANDLER_AGENT.md
│   ├── ROOM_MANAGER_AGENT.md
│   ├── SCORING_AGENT.md
│   ├── AUTH_AGENT.md
│   └── MODELS_AGENT.md
├── src/
│   ├── sockets/gameHandler.ts
│   ├── services/roomManager.ts
│   ├── services/scoring.ts
│   ├── routes/auth.ts
│   ├── models/
│   └── ...
└── ...
```

---

## 🔗 Links Rápidos

| Agente                | Archivo                      | Línea Clave             |
|-------------------|------------------------------|----------------------|
| Game Handler      | src/sockets/gameHandler.ts   | registerGameHandler()  |
| Room Manager      | src/services/roomManager.ts  | getRoomState()         |
| Scoring           | src/services/scoring.ts      | calcScore()            |
| Auth              | src/routes/auth.ts           | /register, /login      |
| Models            | src/models/               | User, Room, Question   |

---

**Última actualización**: 2026-06-15  
**Mantenedor**: Quiz Backend Team
