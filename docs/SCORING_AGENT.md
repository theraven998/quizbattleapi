# Scoring Agent

## Responsabilidad

Calcula la puntuación de un jugador por respuesta correcta en función del tiempo restante. Implementa un modelo lineal donde más rápido = más puntos (máximo 1000, mínimo 0).

## Ubicación

`src/services/scoring.ts`

## Función Principal

### `calcScore(msRemaining: number, msTotal: number): number`

Calcula puntos por respuesta correcta.

```typescript
export function calcScore(msRemaining: number, msTotal: number): number {
  const raw = Math.round(1000 * (msRemaining / msTotal));
  return Math.max(0, raw);
}
```

## Fórmula

```
score = max(0, round(1000 × (msRemaining / msTotal)))
```

### Variables

- **`msRemaining`**: Milisegundos que quedaban cuando se envió la respuesta
  - Rango: [0, msTotal]
  - Origen: `Date.now()` < `state.deadline` → calcula diferencia

- **`msTotal`**: Tiempo total permitido por pregunta (típicamente 20000 ms = 20s)
  - Origen: `room.settings.timePerQ`

### Ejemplos

| Caso                        | Fórmula           | Score | Nota                     |
|---------------------------|------------------|-------|------------------------|
| Responde al instante       | 1000 × 20000/20000 | 1000  | Máximo                 |
| Responde a los 10s         | 1000 × 10000/20000 | 500   | Mitad del tiempo        |
| Responde a los 19.9s       | 1000 × 100/20000   | 5     | Muy tarde              |
| Responde después de deadline| N/A              | 0     | Rechazada en gameHandler |
| Respuesta incorrecta       | N/A              | 0     | No se ejecuta función   |

## Integración

### Llamador

`src/sockets/gameHandler.ts` → `revealAndAdvance()`:

```typescript
const ans = state.answers.get(uid);  // { optionIndex, msRemaining }
let delta = 0;
if (ans && ans.optionIndex === question.correctIndex) {
  delta = calcScore(ans.msRemaining, timePerQ);
}
player.score += delta;
```

### Flujo Completo

```
1. Cliente envía answer(index, option)
   ↓
2. Game Handler valida deadline
   ↓
3. Calcula msRemaining = state.deadline - Date.now()
   ↓
4. Almacena en state.answers:
   { optionIndex: option, msRemaining }
   ↓
5. Timer expira o todos responden
   ↓
6. revealAndAdvance() itera players:
   - Obtiene respuesta: ans = state.answers.get(userId)
   - Verifica correctitud: ans.optionIndex === correctIndex
   - SI correcto: delta = calcScore(ans.msRemaining, timePerQ)
   - Suma: player.score += delta
   ↓
7. Emite scores a todos vía event 'reveal'
```

## Propiedades del Modelo

### Linealidad
- Proporcional al tiempo restante
- Sin curvas, sin bonificadores especiales
- Predecible y justo

### Rango
- **Mínimo garantizado**: 0 (respuesta incorrecta o tardía)
- **Máximo garantizado**: 1000 por pregunta
- **Suma máxima partida**: 1000 × numQuestions (si todas correctas al instante)

### Granularidad
- Redondeo automático con `Math.round()`
- Evita decimales y artefactos de precisión

## Decisiones de Diseño

| Decisión                    | Razón                                           |
|---------------------------|-----------------------------------------------|
| Máximo fijo 1000           | Escala conocida, fácil de comunicar            |
| Lineal no exponencial      | Juego justo, sin penalización excesiva         |
| Redondeo en lugar de piso  | Distribuye mejor (evita sesgo hacia abajo)   |
| `Math.max(0, raw)`         | Nunca puntajes negativos (seguro)              |
| Sin bonificadores contexto | Simplicidad MVP, agrega después si necesario  |

## TODOs / Mejoras Posibles

- [ ] **Multiplicador por dificultad**: ×1.5 para preguntas hard
- [ ] **Bonus streak**: +50 puntos si N respuestas correctas consecutivas
- [ ] **Penalización por speed**: Si responde < 1s, ÷2 (evita clicks ciegos)
- [ ] **Histórico de calcScore**: Logging para análisis
- [ ] **A/B test**: Comparar lineal vs exponencial en partidas reales

## Casos Edge

| Caso                      | Comportamiento            | Seguro |
|------------------------|--------------------------|--------|
| msRemaining > msTotal   | raw > 1000, devuelve 1000 | ✓ (no posible en lógica) |
| msRemaining < 0         | raw < 0, devuelve 0       | ✓ (max() lo maneja)      |
| msTotal = 0             | Div by zero → Infinity    | ✗ (bug potencial)        |
| NaN input              | NaN output                | ✗ (bug potencial)        |

**Mitigación**: Game Handler siempre valida `timePerQ > 0` en settings.

---

**Última actualización**: 2026-06-15
