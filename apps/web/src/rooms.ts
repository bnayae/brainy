import { type RoomSession, z } from "@brainy/game-sdk";
import { need, playerId } from "./backend";

const roomRow = z.object({
  id: z.string(),
  code: z.string(),
  game_id: z.string(),
  pack_id: z.string(),
  host_id: z.string(),
  status: z.enum(["open", "playing"]),
});
export type Room = z.infer<typeof roomRow>;

/** Room messages come from other people's devices, so anything that isn't exactly this is dropped. */
const message = z.object({ from: z.string(), event: z.string().max(24), value: z.number().finite() });

export interface LiveRoom extends RoomSession {
  readonly room: Room;
  readonly isHost: boolean;
  start(): Promise<void>;
  onStart(listener: () => void): () => void;
  leave(): Promise<void>;
}

export async function createRoom(gameId: string, packId: string, maxPlayers: number): Promise<LiveRoom> {
  await playerId();
  const { data, error } = await need().rpc("create_room", { game: gameId, pack: packId, seats: maxPlayers });
  if (error) throw error;
  return connect(roomRow.parse(data));
}

export async function joinRoom(code: string): Promise<LiveRoom> {
  await playerId();
  const { data, error } = await need().rpc("join_room", { room_code: code });
  if (error) throw error;
  return connect(roomRow.parse(data));
}

async function connect(room: Room): Promise<LiveRoom> {
  const db = need();
  const me = await playerId();
  const names = new Map<string, string>();
  const listeners = new Set<(m: z.infer<typeof message>) => void>();
  const playersChanged = new Set<() => void>();
  const startListeners = new Set<() => void>();
  let online = [me];
  let started = room.status === "playing";

  const begin = () => {
    if (started) return;
    started = true;
    for (const tell of startListeners) tell();
  };
  // Names come from the database, never from what another device claims.
  const loadNames = async () => {
    const { data } = await db.rpc("room_players", { room: room.id });
    for (const p of z.array(z.object({ id: z.string(), nickname: z.string() })).parse(data ?? []))
      names.set(p.id, p.nickname);
  };

  await db.realtime.setAuth();
  const channel = db.channel(`brainy-room:${room.id}`, { config: { private: true, presence: { key: me } } });
  channel
    .on("broadcast", { event: "game" }, ({ payload }) => {
      const parsed = message.safeParse(payload);
      if (!parsed.success || !names.has(parsed.data.from)) return;
      if (parsed.data.event === "start") return void (parsed.data.from === room.host_id && begin());
      for (const tell of listeners) tell(parsed.data);
    })
    .on("presence", { event: "sync" }, async () => {
      const here = Object.keys(channel.presenceState());
      if (here.some((id) => !names.has(id))) await loadNames();
      online = here.filter((id) => names.has(id)).sort();
      for (const tell of playersChanged) tell();
    });
  await loadNames();
  await new Promise<void>((ok, fail) => {
    channel.subscribe((status, error) => {
      if (status === "SUBSCRIBED") channel.track({}).then(() => ok(), fail);
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") fail(error ?? new Error(status));
    });
  });
  // The host may have started between joining and listening.
  const { data } = await db.from("rooms").select("status").eq("id", room.id).maybeSingle();
  if (data?.status === "playing") begin();

  const listen = <T>(set: Set<T>, item: T) => {
    set.add(item);
    return () => void set.delete(item);
  };
  const send = (event: string, value: number) =>
    channel.send({ type: "broadcast", event: "game", payload: { from: me, event, value } });

  return {
    room,
    me,
    isHost: room.host_id === me,
    players: () => online,
    nameOf: (id) => names.get(id) ?? "",
    send: (event, value) => void send(event, value),
    on: (event, listener) =>
      listen(listeners, (m: z.infer<typeof message>) => {
        if (m.event === event) listener(m.from, m.value);
      }),
    onPlayers: (listener) => listen(playersChanged, listener),
    onStart: (listener) => {
      if (started) queueMicrotask(listener);
      return listen(startListeners, listener);
    },
    start: async () => {
      const { error } = await db.rpc("start_room", { room: room.id });
      if (error) throw error;
      await send("start", 1);
      begin();
    },
    leave: async () => {
      await db.removeChannel(channel);
      await db.rpc("leave_room", { room: room.id });
    },
  };
}
