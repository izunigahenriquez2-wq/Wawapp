import React, { useEffect, useRef, useState } from "react";
import { Anchor, ArrowLeft, Award, Castle, Check, ChevronRight, CircleHelp, Cloud, Copy, Crown, Gamepad2, Gem, Heart, Home, LockKeyhole, Map, Menu, Plus, RefreshCw, Settings, Shield, Sparkles, Swords, Trophy, Users, Wifi, WifiOff, X } from "lucide-react";
import { api, supabase, watchRoom } from "./lib/sync";
import { commitChange, newRoomCode } from "./lib/room";

const initial = {
  players: [{ name: "Ignacio", avatar: "🧙", xp: 0 }, { name: "Mary", avatar: "🧝", xp: 0 }],
  islandLevel: 1, gems: 0, unlocked: ["🧙", "🧝"],
  buildings: ["🏡"], game: { board: Array(9).fill(""), turn: "X", winner: "", moves: 0 },
  wins: 0, played: 0
};
const read = () => { try { const saved = JSON.parse(localStorage.getItem("wawapp-state") || "{}"); const players = Array.isArray(saved.players) ? saved.players.map((p, i) => ({ ...p, name: !p.name || p.name === "Jugador 1" || p.name === "Jugador 2" ? initial.players[i]?.name || "Jugador" : p.name })) : initial.players; return { ...initial, ...saved, players }; } catch { return initial; } };
const shared = state => Object.fromEntries(Object.keys(initial).map(k => [k, state[k] ?? initial[k]]));
const stored = key => { try { return localStorage.getItem(key); } catch { return null; } };
const avatars = ["🧙", "🧝", "🐉", "🦊", "🧚", "🦄", "🛡️", "🐱"];
const winLines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function outcome(board) { for (const [a,b,c] of winLines) if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a]; return board.every(Boolean) ? "draw" : ""; }

export default function App() {
  const [data, setData] = useState(read);
  const [tab, setTab] = useState("home");
  const [notice, setNotice] = useState("¡Bienvenidos a vuestro reino!");
  const [roomInput, setRoomInput] = useState("");
  const [room, setRoom] = useState(() => stored("wawapp-room") || "");
  const [me, setMe] = useState(() => { const saved = stored("wawapp-me"); return saved === "0" || saved === "1" ? Number(saved) : null; });
  const [busy, setBusy] = useState(false);
  const link = useRef(null);
  const latest = useRef({ code: room, version: 0 });
  const [showSettings, setShowSettings] = useState(false);
  const [draftNames, setDraftNames] = useState(data.players.map(p => p.name));
  const [online, setOnline] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => { localStorage.setItem("wawapp-state", JSON.stringify(data)); }, [data]);
  useEffect(() => {
    const handler = e => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  useEffect(() => { localStorage.setItem("wawapp-room", room); if (me === null) localStorage.removeItem("wawapp-me"); else localStorage.setItem("wawapp-me", String(me)); }, [room, me]);

  // Aplica lo que viene del servidor, descartando respuestas viejas u otras salas.
  const receive = (code, remote) => {
    if (code !== latest.current.code || remote.version < latest.current.version) return;
    latest.current.version = remote.version;
    setData(shared(remote.state));
    setOnline(true);
  };

  useEffect(() => {
    if (!supabase || !room) { setOnline(false); return; }
    if (latest.current.code !== room) latest.current = { code: room, version: 0 };
    const refresh = () => api.get(room).then(r => r && receive(room, r)).catch(() => setOnline(false));
    const watcher = watchRoom(room, refresh);
    link.current = watcher;
    refresh();
    return () => { watcher.stop(); link.current = null; };
  }, [room]);

  // Toda modificación pasa por aquí. Sin Supabase es local.
  const commit = async (change, message) => {
    if (!supabase || !room) {
      const next = change(data);
      if (next) { setData(next); if (message) setNotice(message(next)); }
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const result = await commitChange(api, room, change);
      receive(room, result);
      if (result.saved) { link.current?.notify(); if (message) setNotice(message(result.state)); }
    } catch { setOnline(false); setNotice("No se pudo sincronizar. Revisa la conexión."); }
    finally { setBusy(false); }
  };
  const result = outcome(data.game.board);
  const isOnline = Boolean(supabase && room);
  const mySymbol = me === 0 ? "X" : "O";
  const myTurn = !isOnline || data.game.turn === mySymbol;
  const play = index => commit(d => {
    if (d.game.board[index] || outcome(d.game.board) || (isOnline && d.game.turn !== mySymbol)) return null;
    const board = [...d.game.board]; board[index] = d.game.turn;
    const win = outcome(board);
    return { ...d, game: { board, turn: d.game.turn === "X" ? "O" : "X", winner: win, moves: d.game.moves + 1 },
      played: d.played + (win ? 1 : 0), wins: d.wins + (win && win !== "draw" ? 1 : 0),
      gems: d.gems + (win && win !== "draw" ? 5 : 0),
      players: d.players.map(p => ({ ...p, xp: p.xp + (win && win !== "draw" ? 10 : 1) })) };
  }, next => {
    const win = next.game.winner;
    if (!win) return "";
    return win === "draw" ? "¡Empate! Una buena revancha." : `¡Victoria de ${next.players[win === "X" ? 0 : 1].name}! +5 gemas`;
  });
  const resetGame = () => commit(d => ({ ...d, game: initial.game }), () => "Nueva partida. ¡Que comience el duelo!");
  const enterRoom = (code, state, version) => {
    latest.current = { code, version };
    setData(shared(state)); setRoom(code);
  };
  const createRoom = async () => {
    setBusy(true);
    try {
      const code = newRoomCode();
      if (!await api.create(code, shared(data))) throw new Error();
      enterRoom(code, data, 1); setNotice("Sala creada. Comparte el código.");
    } catch { setNotice("No se pudo crear la sala."); }
    finally { setBusy(false); }
  };
  const joinRoom = async () => {
    const code = roomInput.trim().toUpperCase().replace(/[^A-Z0-9]/g,"");
    if (code.length !== 8) { setNotice("El código tiene 8 caracteres."); return; }
    setBusy(true);
    try {
      const found = await api.get(code);
      if (!found) { setNotice("No existe una sala con ese código."); return; }
      enterRoom(code, found.state, found.version); setRoomInput(""); setNotice("¡Ya estás en la sala!");
    } catch { setNotice("No se pudo conectar. Revisa la conexión."); }
    finally { setBusy(false); }
  };
  const copyRoom = async () => { try { await navigator.clipboard.writeText(room); setCopied(true); setTimeout(()=>setCopied(false),1500); } catch { setNotice(`Código de sala: ${room}`); } };
  const unlock = avatar => commit(d => {
    const owned = d.unlocked.includes(avatar);
    if (!owned && d.gems < 15) { setNotice("Necesitáis 15 gemas para desbloquear este personaje."); return null; }
    return { ...d, gems: owned ? d.gems : d.gems - 15, unlocked: owned ? d.unlocked : [...d.unlocked, avatar],
      players: d.players.map((p,i) => i === me ? { ...p, avatar } : p) };
  });
  const upgradeIsland = () => commit(d => {
    const cost = d.islandLevel * 20;
    if (d.gems < cost) { setNotice(`Necesitáis ${cost} gemas para mejorar la isla.`); return null; }
    return { ...d, gems: d.gems - cost, islandLevel: d.islandLevel + 1,
      buildings: [...d.buildings, ["🌳","🏰","🗼","🌸"][Math.min(d.islandLevel - 1, 3)]] };
  }, () => "¡La isla ha evolucionado!");
  const openSettings = () => { setDraftNames(data.players.map(p => p.name)); setShowSettings(true); };
  const saveNames = () => {
    commit(d => ({ ...d, players: d.players.map((p,i) => isOnline && i !== me ? p : { ...p, name: draftNames[i].trim() || p.name }) }), () => "Perfiles actualizados.");
    setShowSettings(false);
  };
  const install = async () => { if (installPrompt) { installPrompt.prompt(); setInstallPrompt(null); } else setNotice("En iPhone: Safari → Compartir → Añadir a pantalla de inicio."); };
  const chooseProfile = index => { setMe(index); setNotice(`¡Hola, ${data.players[index].name}!`); };
  const switchProfile = () => { setShowSettings(false); setMe(null); setTab("home"); };

  if (me === null) return <div className="profile-picker">
    <div className="picker-brand"><div className="brand-mark"><Sparkles size={22}/></div><div><b>Wawapp</b><small>DUO REALMS</small></div></div>
    <div className="picker-content">
      <small className="eyebrow">VUESTRO UNIVERSO COMPARTIDO</small>
      <h1>¿Quién va a<br/><em>jugar hoy?</em></h1>
      <p>Selecciona tu perfil para entrar a vuestro reino.</p>
      <div className="picker-profiles">{data.players.map((p,i)=><button className="picker-profile" key={i} onClick={()=>chooseProfile(i)}>
        <span className={`picker-avatar picker-avatar-${i}`}>{p.avatar}</span>
        <b>{p.name}</b><small>{i===0?"Jugador 1":"Jugador 2"}</small>
      </button>)}</div>
      <div className="picker-foot">DOS PERFILES · UN MUNDO COMPARTIDO ✦</div>
    </div>
  </div>;

  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark"><Sparkles size={20}/></div><div><b>Wawapp</b><small>DUO REALMS</small></div></div><button className="icon-button" onClick={openSettings} aria-label="Configuración"><Settings size={20}/></button></header>
    <main>
      {tab === "home" && <><section className="hero"><div className="eyebrow"><span className="pulse"/> VUESTRO UNIVERSO COMPARTIDO</div><h1>Dos jugadores.<br/><em>Un solo reino.</em></h1><p>Construid vuestro mundo, desbloquead héroes y jugad a vuestra manera.</p><div className="hero-orb">🏝️<span>✦</span></div></section>
        <section className="room-card"><div className="section-line"><div><small className="eyebrow">VUESTRA SALA PRIVADA</small><h2>Reino compartido</h2></div><span className={`connection ${online?"live":""}`}>{online?<Wifi size={14}/>:<WifiOff size={14}/>} {online?"En línea":"Modo local"}</span></div><div className="players"><div className="player"><div className="avatar">{data.players[0].avatar}</div><b>{data.players[0].name}</b><small>Jugador X</small></div><div className="versus">✦</div><div className="player"><div className="avatar">{data.players[1].avatar}</div><b>{data.players[1].name}</b><small>Jugador O</small></div></div>{supabase && <p className="muted">Este teléfono es:</p>}<div className="join-row">{data.players.map((p,i)=><button key={i} style={{flex:1,padding:"11px"}} disabled={me===i} onClick={()=>setMe(i)}>{me===i?"✓ ":""}{p.name}</button>)}</div>{!supabase ? <p className="note">Modo local: configura Supabase para jugar desde dos teléfonos.</p> : <>{room && <div className="room-code"><div><small>CÓDIGO DE SALA</small><strong>{room}</strong></div><button className="copy-btn" onClick={copyRoom}>{copied?<Check size={17}/>:<Copy size={17}/>} {copied?"Copiado":"Copiar"}</button></div>}<div className="join-row"><input value={roomInput} onChange={e=>setRoomInput(e.target.value)} placeholder="Código de invitación"/><button onClick={joinRoom} disabled={busy}>Unirse</button></div><button className="primary wide" onClick={createRoom} disabled={busy}><Plus size={17}/> Crear sala nueva</button></>}</section>
        <section className="section"><div className="section-line"><h2>Explorad los reinos</h2><span className="muted">4 mundos</span></div><div className="world-grid"><button className="world-card violet" onClick={()=>setTab("games")}><Swords/><b>Duelo</b><small>Competid cara a cara</small><span>→</span></button><button className="world-card teal" onClick={()=>setTab("adventure")}><Users/><b>Cooperativo</b><small>Unid fuerzas</small><span>→</span></button><button className="world-card amber" onClick={()=>setTab("games")}><Gem/><b>Estrategia</b><small>Pensad cada movimiento</small><span>→</span></button><button className="world-card rose" onClick={()=>setTab("games")}><Sparkles/><b>Creatividad</b><small>Imaginad y cread</small><span>→</span></button></div></section>
      </>}
      {tab === "games" && <><div className="page-heading"><small className="eyebrow">EL ARCADE</small><h1>Elegid vuestro<br/><em>próximo juego.</em></h1></div><section className="game-feature"><div className="game-art">⭕ <span>×</span> ❌</div><div><small className="eyebrow">DISPONIBLE AHORA</small><h2>Tres en raya</h2><p>Un clásico duelo de ingenio para dos.</p><button className="primary" onClick={()=>setTab("tic")}>Jugar partida <ChevronRight size={17}/></button></div></section><div className="section-line"><h2>Próximamente</h2><span className="muted">En desarrollo</span></div><div className="coming-list">{[["🚢","Batalla naval","Estrategia por turnos"],["🧠","Memoria","Pon a prueba vuestra atención"],["🎨","Dibuja y adivina","Creatividad a contrarreloj"],["🗝️","Escape Room","Misterios cooperativos"]].map(g=><div className="coming" key={g[1]}><span>{g[0]}</span><div><b>{g[1]}</b><small>{g[2]}</small></div><LockKeyhole size={16}/></div>)}</div></>}
      {tab === "tic" && <><button className="back" onClick={()=>setTab("games")}><ArrowLeft size={16}/> Todos los juegos</button><div className="page-heading"><small className="eyebrow">DUELO · 2 JUGADORES</small><h1>Tres en <em>raya.</em></h1><p>{isOnline ? `Juegas con ${mySymbol}.` : "Turnos alternos en el mismo tablero."}</p></div><div className="tic-card"><div className="turn-label">{result ? (result==="draw"?"¡EMPATE!":"¡TENEMOS GANADOR!") : `TURNO DE ${data.game.turn==="X"?data.players[0].name:data.players[1].name}`}</div><div className="board">{data.game.board.map((v,i)=><button key={i} className={`cell ${v==="X"?"x":v==="O"?"o":""}`} disabled={busy||!myTurn||Boolean(v)||Boolean(result)} onClick={()=>play(i)}>{v}</button>)}</div><div className="game-status">{result?(result==="draw"?"La partida terminó en empate.":`${result==="X"?data.players[0].name:data.players[1].name} gana 5 gemas.`):"¡Buena suerte a ambos!"}</div><button className="primary wide" onClick={resetGame}><RefreshCw size={17}/> {result?"Jugar de nuevo":"Reiniciar partida"}</button></div></>}
      {tab === "adventure" && <><div className="page-heading"><small className="eyebrow">MODO COOPERATIVO</small><h1>Una aventura<br/><em>en equipo.</em></h1><p>Vuestra isla crece con cada logro compartido.</p></div><div className="island-banner"><div className="island-scene">🏝️<span>✨</span></div><div><b>La Isla del Alba</b><small>Nivel {data.islandLevel} · Hogar de vuestro dúo</small></div></div><div className="section-line"><h2>Construcciones</h2><span className="muted">{data.buildings.length} descubiertas</span></div><div className="buildings">{data.buildings.map((b,i)=><div key={i}>{b}</div>)}</div><div className="upgrade-card"><div><small className="eyebrow">SIGUIENTE EVOLUCIÓN</small><h3>Expandir la isla</h3><p>Desbloquead nuevos rincones y decoraciones.</p><small>Coste: {data.islandLevel*20} gemas</small></div><button className="primary" onClick={upgradeIsland}>Mejorar</button></div><div className="note">Las gemas se consiguen ganando partidas. Más misiones cooperativas llegarán en futuras versiones.</div></>}
      {tab === "profile" && <><div className="page-heading"><small className="eyebrow">VUESTRO EQUIPO</small><h1>Héroes del <em>reino.</em></h1></div>{data.players.map((p,i)=><div className="profile-card" key={i}><div className="profile-top"><span className="avatar large">{p.avatar}</span><div><b>{p.name}</b><small>{i===0?"Jugador X":"Jugador O"} · Nivel {Math.floor(p.xp/50)+1}</small></div><button className="text-button" onClick={openSettings}>Editar</button></div><div className="xp-track"><span style={{width:`${p.xp%50*2}%`}}/></div><small className="muted">{p.xp} XP · {50-p.xp%50} XP para el siguiente nivel</small></div>)}<div className="stats-grid"><div><Trophy/><b>{data.wins}</b><small>Victorias</small></div><div><Gamepad2/><b>{data.played}</b><small>Partidas ganadas</small></div><div><Gem/><b>{data.gems}</b><small>Gemas</small></div></div><div className="section"><h2>Personajes</h2><p className="muted">Elegid vuestro héroe. Los nuevos cuestan 15 gemas.</p><div className="avatar-grid">{avatars.map(a=><button key={a} className={`avatar-choice ${data.unlocked.includes(a)?"unlocked":"locked"}`} onClick={()=>unlock(a)}>{a}{!data.unlocked.includes(a)&&<LockKeyhole size={12}/>}</button>)}</div></div></>}
    </main>
    <nav className="bottom-nav">{[{id:"home",icon:Home,label:"Inicio"},{id:"games",icon:Gamepad2,label:"Juegos"},{id:"adventure",icon:Map,label:"Isla"},{id:"profile",icon:Users,label:"Equipo"}].map(n=><button key={n.id} className={tab===n.id||((tab==="tic")&&n.id==="games")?"active":""} onClick={()=>setTab(n.id)}><n.icon size={20}/><small>{n.label}</small></button>)}</nav>
    {notice&&<div className="toast" onClick={()=>setNotice("")}>{notice}<X size={14}/></div>}
    {showSettings&&<div className="modal-backdrop" onClick={()=>setShowSettings(false)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="section-line"><h2>Configuración</h2><button className="icon-button" onClick={()=>setShowSettings(false)}><X/></button></div><label>Nombre jugador 1<input disabled={isOnline&&me!==0} value={draftNames[0]} onChange={e=>setDraftNames([e.target.value,draftNames[1]])}/></label><label>Nombre jugador 2<input disabled={isOnline&&me!==1} value={draftNames[1]} onChange={e=>setDraftNames([draftNames[0],e.target.value])}/></label><button className="primary wide" onClick={saveNames}>Guardar perfiles</button><button className="switch-profile" onClick={switchProfile}>Cambiar de perfil</button><p className="note">{isOnline ? "Los cambios se comparten con la sala." : "Los datos se guardan solo en este dispositivo."}</p></div></div>}
    <footer>WAWAPP · DUO REALMS <span>Hecho para dos ✦</span></footer>
  </div>;
}