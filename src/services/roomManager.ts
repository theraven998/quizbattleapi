import { Room } from '../models/Room';

/** In-memory game loop state keyed by room code */
interface RoomState {
  timer: ReturnType<typeof setTimeout> | null;
  answers: Map<string, { optionIndex: number; msRemaining: number }>;
  deadline: number; // epoch ms
  // Aciertos acumulados por jugador (userId -> nº respuestas correctas)
  correct: Map<string, number>;
  // Total de preguntas mostradas en la partida
  total: number;
}

const roomStates = new Map<string, RoomState>();

export function getRoomState(code: string): RoomState | undefined {
  return roomStates.get(code);
}

export function initRoomState(code: string, total = 0): RoomState {
  const state: RoomState = {
    timer: null,
    answers: new Map(),
    deadline: 0,
    correct: new Map(),
    total,
  };
  roomStates.set(code, state);
  return state;
}

export function clearRoomState(code: string): void {
  const state = roomStates.get(code);
  if (state?.timer) clearTimeout(state.timer);
  roomStates.delete(code);
}

export function setRoomTimer(code: string, cb: () => void, ms: number): void {
  const state = roomStates.get(code);
  if (!state) return;
  if (state.timer) clearTimeout(state.timer);
  state.timer = setTimeout(cb, ms);
}

export function clearRoomTimer(code: string): void {
  const state = roomStates.get(code);
  if (state?.timer) {
    clearTimeout(state.timer);
    state.timer = null;
  }
}

/** Generate a unique 6-char alphanumeric room code */
export async function generateRoomCode(): Promise<string> {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  let exists = true;
  while (exists) {
    code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    const room = await Room.findOne({ code });
    exists = !!room;
  }
  return code;
}
