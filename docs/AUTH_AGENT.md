# Authentication Agent

## Responsabilidad

Maneja registro, login, y generación de tokens JWT. Valida credenciales contra User DB, asegura unicidad de emails/usernames, y emite tokens con expiración de 7 días.

## Ubicación

`src/routes/auth.ts`  
`src/middleware/auth.ts`

## Flujo de Autenticación

### Registro (POST /auth/register)

```
Cliente envía: { email, password, username }
         ↓
Validación Zod:
  - email: formato válido
  - password: mín 6 caracteres
  - username: 3-20 caracteres
         ↓
Verifica unicidad:
  SELECT * FROM User WHERE email = ? OR username = ?
         ↓
SI existe → 409 Conflict { error: "Email or username already taken" }
         ↓
SI válido:
  - Hashea password con bcrypt (salt rounds: default)
  - Crea User en DB
  - Genera JWT
  - Retorna { token, user { id, email, username, avatar, elo, createdAt } }
```

### Login (POST /auth/login)

```
Cliente envía: { identifier, password } OR { email, password }
         ↓
Validación Zod:
  - identifier XOR email requerido
  - password requerido
         ↓
Busca User:
  SELECT * FROM User WHERE email = ? OR username = ?
         ↓
SI no existe → 401 Unauthorized { error: "Invalid email or password" }
         ↓
Verifica password:
  bcrypt.compare(inputPassword, hashedPassword)
         ↓
SI no coincide → 401 Unauthorized { error: "Invalid email or password" }
         ↓
SI válido:
  - Genera JWT
  - Retorna { token, user { ... } }
```

### Token Generation

```typescript
function signToken(userId: string, username: string): string {
  const secret = process.env['JWT_SECRET'] ?? 'changeme';
  return jwt.sign({ userId, username }, secret, { expiresIn: '7d' });
}
```

**Payload JWT:**
```json
{
  "userId": "507f1f77bcf86cd799439011",
  "username": "johndoe",
  "iat": 1719504600,
  "exp": 1720109400
}
```

**Propiedades:**
- Secret: env variable `JWT_SECRET`
- Fallback: `'changeme'` (⚠️ INSEGURO en prod)
- Expiración: 7 días
- Algoritmo: HS256 (default jwt.sign)

## Validación de Request

### Schemas Zod

#### RegisterSchema

```typescript
{
  email: string (formato email)
  password: string (min 6)
  username: string (3-20)
}
```

#### LoginSchema

```typescript
{
  identifier: string (min 1) [OPTIONAL]   // email OR username
  email: string (min 1) [OPTIONAL]        // backward compat
  password: string
}
// Refine: al menos identifier O email debe estar presente
```

## Response Format

### Success (200/201)

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "email": "john@example.com",
    "username": "johndoe",
    "avatar": "https://...",
    "elo": 1200,
    "createdAt": "2026-06-15T10:30:00Z"
  }
}
```

### Error (4xx)

```json
{
  "error": "Email or username already taken"
}
```

O Zod validation error:

```json
{
  "error": "Validation error",
  "details": [
    { "path": "password", "message": "String must contain at least 6 character(s)" }
  ]
}
```

## Socket.io Auth Middleware

En `gameHandler.ts`:

```typescript
io.use((socket: Socket, next) => {
  const token = socket.handshake.auth['token'];
  if (!token) return next(new Error('No token'));
  try {
    const secret = process.env['JWT_SECRET'] ?? 'changeme';
    const payload = jwt.verify(token, secret) as AuthPayload;
    socket.data.userId = payload.userId;
    socket.data.username = payload.username;
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});
```

**Flujo:**
1. Cliente pasa token en `socket.handshake.auth['token']`
2. Server verifica signature
3. SI inválido/expirado → rechaza conexión
4. SI válido → set `socket.data` (userId, username)

## Modelo User

```typescript
interface IUser extends Document {
  email: string (unique)
  username: string (unique)
  password: string (hashed)
  avatar: string (URL o default)
  elo: number (default 1200)
  createdAt: Date
}
```

## Validaciones

| Check                 | Punto                                    | Error Code |
|-------------------|----------------------------------------|-----------|
| Email duplicate     | Register                                | 409        |
| Username duplicate  | Register                                | 409        |
| Email inválido      | Register, Login                         | 400        |
| Password < 6 chars  | Register                                | 400        |
| Username 3-20 chars | Register                                | 400        |
| Email/password no match | Login                                  | 401        |
| Token inválido      | Socket.io connection                    | error      |
| Token expirado      | Socket.io connection                    | error      |

## Seguridad

| Aspecto                 | Status | Notas                                       |
|---------------------|--------|---------------------------------------------|
| Password hashing    | ✓      | bcrypt con salt automático                 |
| Token signature     | ✓      | HS256                                      |
| HTTPS              | ⚠️     | Asumido en producción (no forzado en código) |
| JWT expiration      | ✓      | 7 días                                     |
| JWT_SECRET fallback | ⚠️     | 'changeme' en dev solo (CAMBIAR EN PROD)  |
| Rate limiting       | ✗      | TODO: implementar para register/login      |
| Input sanitization  | ✓      | Zod valida todo                           |
| XSS en response     | ✓      | JSON response, no HTML                     |
| Timing attack       | ⚠️     | bcrypt.compare es timing-safe             |

## Casos Edge

| Caso                        | Behavior                              |
|---------------------------|-------------------------------------|
| Email con mayúsculas       | User.findOne() es case-sensitive (DB) |
| Username case-insensitive? | No, distinto caso = distinto usuario |
| Contraseña con espacios    | Aceptada (bcrypt la hashea completa) |
| Múltiples tokens activos   | Cada login genera token nuevo        |
| Token expirado pero usado  | Rechazado en socket connection      |

## TODOs / Mejoras

- [ ] Rate limiting: 5 intentos register/login por IP per hour
- [ ] Email verification: Verificar email antes de activar cuenta
- [ ] Password reset: Flow con token temporal
- [ ] Cambio de contraseña: Endpoint /auth/change-password
- [ ] Logout: Blacklist de tokens (caro, usar en prod si es crítico)
- [ ] OAuth: Integración con Google/GitHub
- [ ] JWT_SECRET: Cargar desde secure store (AWS Secrets, etc.)

## Dependencias

- `express`: Routing HTTP
- `bcrypt`: Hashing de passwords
- `jsonwebtoken`: Generación/verificación JWT
- `zod`: Validación de schemas
- `User`: Modelo Mongoose

---

**Última actualización**: 2026-06-15
