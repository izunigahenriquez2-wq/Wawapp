// Lógica de sala, sin React ni Supabase, para poder probarla.
export function newRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), n => chars[n % chars.length]).join("");
}

/*
  change(actual) devuelve el estado nuevo, o null si la acción ya no es válida.
  Si el otro teléfono guardó antes, se relee la sala y se vuelve a aplicar.
*/
export async function commitChange(api, code, change) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const room = await api.get(code);
    if (!room) throw new Error("La sala no existe");
    const next = change(room.state);
    if (!next) return { ...room, saved: false };
    const version = await api.save(code, next, room.version);
    if (version) return { state: next, version, saved: true };
  }
  throw new Error("No se pudo guardar");
}
