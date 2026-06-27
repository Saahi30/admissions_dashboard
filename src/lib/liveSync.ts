import masterCsv from "../data/master.csv?raw";

export interface LiveSyncPayload {
  version: number;
  csvText: string;
  updatedAt: number;
  updatedBy: string;
  filename: string;
}

const STORAGE_KEY_ROOM = "polaris_live_room_id_v1";
const STORAGE_KEY_PAYLOAD = "polaris_live_payload_v1";
const STORAGE_KEY_NAME = "polaris_uploader_name_v1";
const CHANNEL_NAME = "polaris_live_broadcast_v1";

// 24-char hex default ID (MongoDB ObjectId format used by JSONBlob)
const DEFAULT_ROOM_ID = "019533f01122334455667788";

export function getUploaderName(): string {
  if (typeof window === "undefined") return "Admission Team";
  return localStorage.getItem(STORAGE_KEY_NAME) || "Admission Team";
}

export function setUploaderName(name: string) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY_NAME, name.trim() || "Admission Team");
  }
}

export function getRoomId(): string {
  if (typeof window === "undefined") return DEFAULT_ROOM_ID;
  const urlParam = new URLSearchParams(window.location.search).get("room");
  if (urlParam && urlParam.trim().length > 4) {
    localStorage.setItem(STORAGE_KEY_ROOM, urlParam.trim());
    return urlParam.trim();
  }
  return localStorage.getItem(STORAGE_KEY_ROOM) || DEFAULT_ROOM_ID;
}

export function getShareableRoomUrl(): string {
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.href);
  url.searchParams.set("room", getRoomId());
  return url.toString();
}

/** Initial payload using bundled master CSV */
export function getDefaultPayload(): LiveSyncPayload {
  return {
    version: 1,
    csvText: masterCsv,
    updatedAt: Date.now() - 3600000, // 1 hour ago
    updatedBy: "Master Dataset",
    filename: "master.csv",
  };
}

/** Fetch current remote payload from cloud room */
export async function fetchRemotePayload(roomId = getRoomId()): Promise<LiveSyncPayload | null> {
  try {
    const res = await fetch(`https://jsonblob.com/api/jsonBlob/${roomId}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (res.status === 200) {
      const data = await res.json();
      if (data && typeof data === "object" && typeof data.csvText === "string") {
        return data as LiveSyncPayload;
      }
    }
  } catch {
    // Fallback to local storage payload if network fails
  }

  if (typeof window !== "undefined") {
    const cached = localStorage.getItem(STORAGE_KEY_PAYLOAD);
    if (cached) {
      try {
        return JSON.parse(cached) as LiveSyncPayload;
      } catch {
        // ignore
      }
    }
  }
  return null;
}

/** Push new CSV payload to cloud room and broadcast to all open tabs */
export async function pushRemotePayload(payload: LiveSyncPayload): Promise<string> {
  let currentRoomId = getRoomId();

  // Cache locally
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY_PAYLOAD, JSON.stringify(payload));
    try {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage(payload);
      channel.close();
    } catch {
      // ignore if BroadcastChannel unsupported
    }
  }

  try {
    // Try updating existing room
    const putRes = await fetch(`https://jsonblob.com/api/jsonBlob/${currentRoomId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });

    if (putRes.status === 200) {
      return currentRoomId;
    }

    // If room 404s or fails, create a new one via POST
    const postRes = await fetch("https://jsonblob.com/api/jsonBlob", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });

    if (postRes.status === 201 || postRes.status === 200) {
      const loc = postRes.headers.get("Location");
      if (loc) {
        const parts = loc.split("/");
        const newId = parts[parts.length - 1];
        if (newId) {
          currentRoomId = newId;
          if (typeof window !== "undefined") {
            localStorage.setItem(STORAGE_KEY_ROOM, newId);
          }
        }
      }
    }
  } catch {
    // Ignore network failure; local cache + BroadcastChannel still keep local users in sync
  }

  return currentRoomId;
}

/** Subscribe to multi-tab BroadcastChannel updates */
export function subscribeLocalBroadcast(onUpdate: (payload: LiveSyncPayload) => void): () => void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return () => {};
  }
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.onmessage = (event) => {
    if (event.data && event.data.csvText) {
      onUpdate(event.data as LiveSyncPayload);
    }
  };
  return () => {
    channel.close();
  };
}
