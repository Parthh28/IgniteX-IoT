import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  ContactSubmission,
  Event,
  EventPhoto,
  Registration,
  TeamMember,
} from '@/lib/types';

interface LocalSandboxStore {
  addedEvents: Event[];
  updatedEvents: Record<string, Partial<Event>>;
  deletedEventIds: string[];

  addedMembers: TeamMember[];
  updatedMembers: Record<string, Partial<TeamMember>>;
  deletedMemberIds: string[];

  addedPhotos: EventPhoto[];
  deletedPhotoIds: string[];

  addedRegistrations: Registration[];
  deletedRegistrationIds: string[];

  deletedMessageIds: string[];
}

const EMPTY_STORE: LocalSandboxStore = {
  addedEvents: [],
  updatedEvents: {},
  deletedEventIds: [],
  addedMembers: [],
  updatedMembers: {},
  deletedMemberIds: [],
  addedPhotos: [],
  deletedPhotoIds: [],
  addedRegistrations: [],
  deletedRegistrationIds: [],
  deletedMessageIds: [],
};

const STORE_PATH = path.join(process.cwd(), '.local-dev-data.json');
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads-dev');

/**
 * Active ONLY on localhost (`NODE_ENV !== 'production'`) unless explicitly
 * disabled via `ALLOW_LOCAL_PROD_WRITES=true`.
 * Production builds (Vercel) NEVER use the local sandbox.
 */
export function isLocalSandboxActive(): boolean {
  return (
    process.env.NODE_ENV !== 'production' &&
    process.env.ALLOW_LOCAL_PROD_WRITES !== 'true'
  );
}

function readStore(): LocalSandboxStore {
  if (!isLocalSandboxActive()) return { ...EMPTY_STORE };
  try {
    if (!fs.existsSync(STORE_PATH)) return { ...EMPTY_STORE };
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalSandboxStore>;
    return {
      addedEvents: parsed.addedEvents || [],
      updatedEvents: parsed.updatedEvents || {},
      deletedEventIds: parsed.deletedEventIds || [],
      addedMembers: parsed.addedMembers || [],
      updatedMembers: parsed.updatedMembers || {},
      deletedMemberIds: parsed.deletedMemberIds || [],
      addedPhotos: parsed.addedPhotos || [],
      deletedPhotoIds: parsed.deletedPhotoIds || [],
      addedRegistrations: parsed.addedRegistrations || [],
      deletedRegistrationIds: parsed.deletedRegistrationIds || [],
      deletedMessageIds: parsed.deletedMessageIds || [],
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function writeStore(store: LocalSandboxStore): void {
  if (!isLocalSandboxActive()) return;
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

export function resetLocalSandbox(): void {
  if (!isLocalSandboxActive()) return;
  try {
    if (fs.existsSync(STORE_PATH)) fs.unlinkSync(STORE_PATH);
    if (fs.existsSync(UPLOADS_DIR)) {
      fs.rmSync(UPLOADS_DIR, { recursive: true, force: true });
    }
  } catch {
    // ignore cleanup errors
  }
}

export function saveLocalUpload(
  buffer: Buffer,
  ext: string,
  nameHint: string
): string {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const safeSlug =
    nameHint
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'photo';
  const filename = `${safeSlug}-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
  return `/uploads-dev/${filename}`;
}

// ==========================================
// Merge Helpers (Live Supabase + Local Overlay)
// ==========================================

export function mergeEvents(liveEvents: Event[]): Event[] {
  if (!isLocalSandboxActive()) return liveEvents;
  const store = readStore();
  const deleted = new Set(store.deletedEventIds);

  const mergedLive = liveEvents
    .filter((ev) => !deleted.has(ev.id))
    .map((ev) =>
      store.updatedEvents[ev.id] ? { ...ev, ...store.updatedEvents[ev.id] } : ev
    );

  const mergedAdded = store.addedEvents
    .filter((ev) => !deleted.has(ev.id))
    .map((ev) =>
      store.updatedEvents[ev.id] ? { ...ev, ...store.updatedEvents[ev.id] } : ev
    );

  return [...mergedAdded, ...mergedLive];
}

export function mergeTeamMembers(liveMembers: TeamMember[]): TeamMember[] {
  if (!isLocalSandboxActive()) return liveMembers;
  const store = readStore();
  const deleted = new Set(store.deletedMemberIds);

  const mergedLive = liveMembers
    .filter((m) => !deleted.has(m.id))
    .map((m) =>
      store.updatedMembers[m.id] ? { ...m, ...store.updatedMembers[m.id] } : m
    );

  const mergedAdded = store.addedMembers
    .filter((m) => !deleted.has(m.id))
    .map((m) =>
      store.updatedMembers[m.id] ? { ...m, ...store.updatedMembers[m.id] } : m
    );

  return [...mergedLive, ...mergedAdded].sort(
    (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)
  );
}

export function mergePhotos(livePhotos: EventPhoto[]): EventPhoto[] {
  if (!isLocalSandboxActive()) return livePhotos;
  const store = readStore();
  const deleted = new Set(store.deletedPhotoIds);

  return [
    ...store.addedPhotos.filter((p) => !deleted.has(p.id)),
    ...livePhotos.filter((p) => !deleted.has(p.id)),
  ].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
}

export function mergeRegistrations(liveRegs: Registration[]): Registration[] {
  if (!isLocalSandboxActive()) return liveRegs;
  const store = readStore();
  const deleted = new Set(store.deletedRegistrationIds);
  return [
    ...store.addedRegistrations.filter((r) => !r.id || !deleted.has(r.id)),
    ...liveRegs.filter((r) => !r.id || !deleted.has(r.id)),
  ];
}

export function mergeMessages(
  liveMsgs: ContactSubmission[]
): ContactSubmission[] {
  if (!isLocalSandboxActive()) return liveMsgs;
  const store = readStore();
  const deleted = new Set(store.deletedMessageIds);
  return liveMsgs.filter((m) => !m.id || !deleted.has(m.id));
}

// ==========================================
// Local Write Helpers (Never Touch Live DB)
// ==========================================

export function localAddEvent(data: Omit<Event, 'id' | 'created_at'>): Event {
  const store = readStore();
  const ev: Event = {
    ...data,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };
  store.addedEvents.unshift(ev);
  writeStore(store);
  return ev;
}

export function localUpdateEvent(id: string, patch: Partial<Event>): void {
  const store = readStore();
  const addedIdx = store.addedEvents.findIndex((e) => e.id === id);
  if (addedIdx >= 0) {
    store.addedEvents[addedIdx] = { ...store.addedEvents[addedIdx], ...patch };
  } else {
    store.updatedEvents[id] = { ...(store.updatedEvents[id] || {}), ...patch };
  }
  writeStore(store);
}

export function localDeleteEvent(id: string): void {
  const store = readStore();
  store.addedEvents = store.addedEvents.filter((e) => e.id !== id);
  delete store.updatedEvents[id];
  if (!store.deletedEventIds.includes(id)) {
    store.deletedEventIds.push(id);
  }
  writeStore(store);
}

export function localAddMember(
  data: Omit<TeamMember, 'id' | 'created_at'>
): TeamMember {
  const store = readStore();
  const member: TeamMember = {
    ...data,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };
  store.addedMembers.push(member);
  writeStore(store);
  return member;
}

export function localUpdateMember(
  id: string,
  patch: Partial<TeamMember>
): void {
  const store = readStore();
  const addedIdx = store.addedMembers.findIndex((m) => m.id === id);
  if (addedIdx >= 0) {
    store.addedMembers[addedIdx] = {
      ...store.addedMembers[addedIdx],
      ...patch,
    };
  } else {
    store.updatedMembers[id] = {
      ...(store.updatedMembers[id] || {}),
      ...patch,
    };
  }
  writeStore(store);
}

export function localDeleteMember(id: string): void {
  const store = readStore();
  store.addedMembers = store.addedMembers.filter((m) => m.id !== id);
  delete store.updatedMembers[id];
  if (!store.deletedMemberIds.includes(id)) {
    store.deletedMemberIds.push(id);
  }
  writeStore(store);
}

export function localAddPhoto(
  data: Omit<EventPhoto, 'id' | 'created_at'>
): EventPhoto {
  const store = readStore();
  const photo: EventPhoto = {
    ...data,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };
  store.addedPhotos.unshift(photo);
  writeStore(store);
  return photo;
}

export function localDeletePhoto(id: string): void {
  const store = readStore();
  store.addedPhotos = store.addedPhotos.filter((p) => p.id !== id);
  if (!store.deletedPhotoIds.includes(id)) {
    store.deletedPhotoIds.push(id);
  }
  writeStore(store);
}

export function localAddRegistration(
  data: Omit<Registration, 'id' | 'created_at'>
): Registration {
  const store = readStore();
  const reg: Registration = {
    ...data,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };
  store.addedRegistrations.unshift(reg);
  writeStore(store);
  return reg;
}

export function localDeleteRegistration(id: string): void {
  const store = readStore();
  store.addedRegistrations = store.addedRegistrations.filter(
    (r) => r.id !== id
  );
  if (!store.deletedRegistrationIds.includes(id)) {
    store.deletedRegistrationIds.push(id);
  }
  writeStore(store);
}

export function localDeleteMessage(id: string): void {
  const store = readStore();
  if (!store.deletedMessageIds.includes(id)) {
    store.deletedMessageIds.push(id);
  }
  writeStore(store);
}
