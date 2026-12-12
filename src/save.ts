import { create } from "zustand";
import { initial, act, type WorldState } from "./world";

type Save = {
  revision?: number;
  schemaVersion: 1;
  current: WorldState;
  safe: WorldState;
  archive: string[];
};
type Store = {
  data: Save | null;
  ready: boolean;
  error: boolean;
  load: () => Promise<void>;
  start: () => void;
  retry: () => void;
  run: (id: string) => void;
};
const connection = new Promise<IDBDatabase>((resolve, reject) => {
  const open = indexedDB.open("mars-solitude", 1);
  open.onupgradeneeded = () => open.result.createObjectStore("mission");
  open.onsuccess = () => resolve(open.result);
  open.onerror = () => reject(open.error);
});
async function slot(data?: Save) {
  const db = await connection;
  return new Promise<Save>((resolve, reject) => {
    const tx = db.transaction("mission", data ? "readwrite" : "readonly");
    const store = tx.objectStore("mission");
    const request = data ? store.put(data, 1) : store.get(1);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
export const useGame = create<Store>((set, get) => {
  function commit(data: Save) {
    data.revision = (get().data?.revision ?? 0) + 1;
    try {
      localStorage.setItem("mars-pending", JSON.stringify(data));
    } catch {
      set({ error: true });
    }
    set({ data });
    slot(data)
      .then(() => {
        if (localStorage.getItem("mars-pending") === JSON.stringify(data))
          localStorage.removeItem("mars-pending");
      })
      .catch(() => set({ error: true }));
  }
  return {
    ready: false,
    error: false,
    data: null,
    async load() {
      try {
        const data = await slot();
        const pending: Save | null = JSON.parse(
          localStorage.getItem("mars-pending") || "null",
        );
        if (
          pending?.schemaVersion === 1 &&
          (pending.revision ?? 0) > (data?.revision ?? 0)
        ) {
          set({ data: pending });
          commit(pending);
        } else if (data?.schemaVersion === 1) set({ data });
      } catch {
        set({ error: true });
      } finally {
        set({ ready: true });
      }
    },
    start() {
      const current = initial();
      commit({
        schemaVersion: 1,
        current,
        safe: current,
        archive: current.history,
      });
    },
    retry() {
      const d = get().data!;
      commit({ ...d, current: d.safe });
    },
    run(id) {
      const d = get().data!,
        current = act(d.current, id);
      const safe =
        current.end !== "C" &&
        current.oxygen > 25 &&
        current.water > 1 &&
        current.site === "hab"
          ? current
          : d.safe;
      commit({
        schemaVersion: 1,
        current,
        safe,
        archive: [...new Set([...d.archive, ...current.history])],
      });
    },
  };
});
