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

// Un solo canal por sala. Solo avisa "hubo cambios"; el estado se lee de la base.
export function watchRoom(code, onChange) {
  const channel = supabase.channel(`wawapp-room-${code}`);
  channel.on("broadcast", { event: "changed" }, onChange);
  channel.subscribe(status => { if (status === "SUBSCRIBED") onChange(); });
  // iOS suspende la app en segundo plano: al volver, releer.
  const onVisible = () => { if (document.visibilityState === "visible") onChange(); };
  document.addEventListener("visibilitychange", onVisible);
  return {
    notify: () => channel.send({ type: "broadcast", event: "changed", payload: {} }),
    stop: () => { document.removeEventListener("visibilitychange", onVisible); supabase.removeChannel(channel); }
  };
}
