import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = url && key ? createClient(url, key) : null;

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

export const api = {
  create: (code, state) => rpc("create_room", { p_code: code, p_state: state }),
  get: async code => (await rpc("get_room", { p_code: code }))[0] ?? null,
  save: (code, state, version) => rpc("save_room", { p_code: code, p_state: state, p_version: version })
};

// Un solo canal por sala: avisa cambios y muestra quién está conectado.
export function watchRoom(code, onChange, onPeers) {
  const id = Math.random().toString(36).slice(2); // identifica a este teléfono
  const channel = supabase.channel(`wawapp-room-${code}`, { config: { presence: { key: id } } });
  let status = null, joined = false;
  const publish = () => { if (joined) status ? channel.track(status) : channel.untrack(); };
  channel.on("broadcast", { event: "changed" }, onChange);
  channel.on("presence", { event: "sync" }, () => {
    onPeers(Object.entries(channel.presenceState()).filter(([key]) => key !== id).flatMap(([, list]) => list));
  });
  channel.subscribe(state => {
    joined = state === "SUBSCRIBED";
    if (joined) { onChange(); publish(); } else onPeers([]);
  });
  // iOS suspende la app en segundo plano: al volver, releer.
  const onVisible = () => { if (document.visibilityState === "visible") { onChange(); publish(); } };
  document.addEventListener("visibilitychange", onVisible);
  return {
    notify: () => channel.send({ type: "broadcast", event: "changed", payload: {} }),
    setStatus: next => { status = next; publish(); },
    stop: () => { document.removeEventListener("visibilitychange", onVisible); supabase.removeChannel(channel); }
  };
}
