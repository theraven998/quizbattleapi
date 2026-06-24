# Política de Documentación — Fuente de Verdad

## Propósito

Toda lógica de negocio, agentes y flujos principales **DEBE estar documentados** en este repositorio. La documentación es la **fuente de verdad** para el comportamiento del sistema.

## Estructura

```
/docs
  ├── GAME_HANDLER_AGENT.md      # Orquestación de partidas (sockets)
  ├── ROOM_MANAGER_AGENT.md      # Gestión de estado de salas
  ├── SCORING_AGENT.md           # Lógica de cálculo de puntuación
  ├── AUTH_AGENT.md              # Autenticación y autorización
  ├── MODELS_AGENT.md            # Estructura de datos principales
  └── ROUTES_AND_API.md          # Endpoints y rutas
```

## Regla Fundamental

**Antes de cualquier cambio de código:**

1. **Actualizar** la documentación relacionada en `/docs`
2. **Documentar** la razón del cambio (no solo el QUÉ, sino el POR QUÉ)
3. **Marcar cambios** con fecha y contexto cuando sea relevante
4. **Verificar coherencia** entre docs y código — no deben divergir

## Cambios que Requieren Documentación

- ✅ Nuevos eventos socket o handlers
- ✅ Cambios en lógica de scoring
- ✅ Modificaciones a estados de sala
- ✅ Cambios en flujos de autenticación
- ✅ Nuevas rutas o endpoints
- ✅ Cambios en modelos de datos
- ✅ Adiciones o modificaciones de validaciones

## Cambios que NO Requieren Documentación

- ❌ Refactorings sin cambio de comportamiento
- ❌ Cambios de nombres internos (variables locales)
- ❌ Formateo de código
- ❌ Optimizaciones transparentes

## Proceso de Revisión

Toda PR **DEBE incluir**:

```markdown
## Changes

- [ ] Código actualizado
- [ ] Documentación en /docs actualizada
- [ ] Comportamiento externo sin cambios O documentado
```

## Cómo Mantenerla

Cada archivo `.md` en `/docs` tiene estructura:

```markdown
# [Nombre del Agente]

## Responsabilidad
Brief de qué hace.

## Ubicación
`src/path/to/file.ts`

## Lógica Principal
- Flujos clave
- Estados
- Transiciones

## Eventos/Endpoints
- Qué escucha/expone
- Parámetros
- Retornos

## Estado Interno
- Qué se almacena en memoria
- TTL o ciclo de limpieza

## Casos Edge/TODOs
- Limitaciones conocidas
- Mejoras planeadas
```

---

**Última actualización:** 2026-06-15  
**Mantenedor:** Sistema de Quiz Multiplayer
