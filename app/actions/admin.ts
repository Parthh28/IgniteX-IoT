'use server';

import { revalidatePath } from 'next/cache';
import {
  getAdminEmail,
  isSupabaseAdminSession,
} from '@/lib/admin-auth';
import {
  isLocalSandboxActive,
  localAddEvent,
  localAddMember,
  localAddPhoto,
  localDeleteEvent,
  localDeleteMember,
  localDeleteMessage,
  localDeletePhoto,
  localDeleteRegistration,
  localUpdateEvent,
  localUpdateMember,
  resetLocalSandbox,
  saveLocalUpload,
} from '@/lib/local-sandbox';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { ActionResponse, EventMode, EventStatus } from '@/lib/types';

function revalidateAllSitePages() {
  revalidatePath('/');
  revalidatePath('/events');
  revalidatePath('/gallery');
  revalidatePath('/team');
  revalidatePath('/admin');
}

async function requireAdminAndDb() {
  if (!isSupabaseConfigured()) {
    return {
      ok: false as const,
      response: {
        success: false,
        message:
          'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.',
        error: 'Supabase not configured',
      },
    };
  }

  const isRealAdmin = await isSupabaseAdminSession();
  if (!isRealAdmin) {
    return {
      ok: false as const,
      response: {
        success: false,
        message:
          'Sign in with your real Supabase Admin account (created in Supabase Auth) to save database changes.',
        error: 'Unauthorized',
      },
    };
  }

  const db = await createClient();
  return { ok: true as const, db };
}

function validateOptionalHttpUrl(
  raw: string | null,
  fieldLabel: string
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (!raw) return { ok: true, value: null };
  if (raw.startsWith('/') && !raw.startsWith('//')) {
    return { ok: true, value: raw };
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        ok: false,
        error: `${fieldLabel} must start with https:// or http://.`,
      };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, error: `${fieldLabel} must be a valid URL.` };
  }
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function detectImageFromMagicBytes(
  buf: Buffer
): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // GIF: 47 49 46 38
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38
  ) {
    return { ext: 'gif', mime: 'image/gif' };
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

async function uploadImageToBucket(
  db: Awaited<ReturnType<typeof createClient>>,
  bucket: 'member-photos' | 'gallery-photos',
  file: File,
  nameHint: string
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (file.size > MAX_PHOTO_BYTES) {
    return {
      ok: false,
      error: 'Photo must be smaller than 5 MB.',
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageFromMagicBytes(buffer);
  if (!detected) {
    return {
      ok: false,
      error: 'Invalid image file. Only genuine JPG, PNG, WebP, or GIF images are allowed.',
    };
  }

  // On localhost sandbox, save uploads locally so live Supabase Storage is never touched
  if (isLocalSandboxActive()) {
    const localUrl = saveLocalUpload(buffer, detected.ext, nameHint);
    return { ok: true, url: localUrl };
  }

  const safeSlug =
    nameHint
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'photo';
  const filePath = `${safeSlug}-${Date.now()}.${detected.ext}`;

  const { error } = await db.storage
    .from(bucket)
    .upload(filePath, buffer, {
      contentType: detected.mime,
      upsert: true,
    });

  if (error) {
    if (error.message.toLowerCase().includes('not found')) {
      return {
        ok: false,
        error: `Storage bucket "${bucket}" not found. Run Section 4 of supabase/seed.sql in your Supabase SQL Editor first.`,
      };
    }
    return {
      ok: false,
      error: `Photo upload failed: ${error.message}`,
    };
  }

  const { data: urlData } = db.storage
    .from(bucket)
    .getPublicUrl(filePath);

  return { ok: true, url: urlData.publicUrl };
}

async function uploadMemberPhotoFile(
  db: Awaited<ReturnType<typeof createClient>>,
  file: File,
  memberName: string
) {
  return uploadImageToBucket(db, 'member-photos', file, memberName);
}

export async function adminLogin(
  _prevState: ActionResponse | null,
  formData: FormData
): Promise<ActionResponse> {
  const email = (formData.get('email') as string)?.trim().toLowerCase() || '';
  const password = (formData.get('password') as string) || '';

  if (!email || !password) {
    return {
      success: false,
      message: 'Please enter your admin email and password.',
      error: 'Missing credentials',
    };
  }

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (!error && data.user?.email?.toLowerCase() === getAdminEmail()) {
      revalidatePath('/admin');
      return { success: true, message: 'Signed in to IgniteX Admin Console.' };
    }
    if (!error && data.user) {
      await supabase.auth.signOut();
      return {
        success: false,
        message: 'This account does not have Admin permissions.',
        error: 'Forbidden',
      };
    }
  }

  return {
    success: false,
    message: 'Incorrect admin email or password.',
    error: 'Invalid credentials',
  };
}

export async function adminLogout(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  revalidatePath('/', 'layout');
  revalidatePath('/admin');
}

function parseEventForm(formData: FormData) {
  const title = (formData.get('title') as string)?.trim() || '';
  const description = (formData.get('description') as string)?.trim() || '';
  const date = (formData.get('date') as string)?.trim() || '';
  const time = (formData.get('time') as string)?.trim() || null;
  const venue = (formData.get('venue') as string)?.trim() || '';
  const mode = ((formData.get('mode') as string)?.trim() || 'offline') as EventMode;
  const tag = (formData.get('tag') as string)?.trim() || 'Workshop';
  const status = ((formData.get('status') as string)?.trim() || 'upcoming') as EventStatus;
  const registration_link =
    (formData.get('registration_link') as string)?.trim() || null;

  return {
    title,
    description,
    date,
    time,
    venue,
    mode,
    tag,
    status,
    registration_link,
  };
}

export async function createEvent(
  _prevState: ActionResponse | null,
  formData: FormData
): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  const payload = parseEventForm(formData);
  if (!payload.title || !payload.description || !payload.date || !payload.venue) {
    return {
      success: false,
      message: 'Title, description, date, and venue are required.',
      error: 'Missing required fields',
    };
  }

  const linkCheck = validateOptionalHttpUrl(
    payload.registration_link,
    'Registration link'
  );
  if (!linkCheck.ok) {
    return { success: false, message: linkCheck.error, error: linkCheck.error };
  }
  payload.registration_link = linkCheck.value;

  let image_url: string | null = null;
  const thumbFile = formData.get('thumbnail_file');
  if (thumbFile instanceof File && thumbFile.size > 0) {
    const uploadRes = await uploadImageToBucket(
      guard.db,
      'gallery-photos',
      thumbFile,
      `event-${payload.title}`
    );
    if (!uploadRes.ok) {
      return { success: false, message: uploadRes.error, error: uploadRes.error };
    }
    image_url = uploadRes.url;
  }

  if (isLocalSandboxActive()) {
    localAddEvent({ ...payload, image_url });
    revalidateAllSitePages();
    return {
      success: true,
      message: `[Localhost Sandbox] Event "${payload.title}" created locally (live site untouched).`,
    };
  }

  const { error } = await guard.db
    .from('events')
    .insert({ ...payload, image_url });
  if (error) {
    return {
      success: false,
      message: `Failed to create event: ${error.message}`,
      error: error.message,
    };
  }

  revalidateAllSitePages();
  return { success: true, message: `Event "${payload.title}" created.` };
}

export async function updateEvent(
  _prevState: ActionResponse | null,
  formData: FormData
): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  const id = (formData.get('id') as string)?.trim();
  if (!id) {
    return { success: false, message: 'Missing event ID.', error: 'Missing ID' };
  }

  const payload = parseEventForm(formData);
  if (!payload.title || !payload.description || !payload.date || !payload.venue) {
    return {
      success: false,
      message: 'Title, description, date, and venue are required.',
      error: 'Missing required fields',
    };
  }

  const linkCheck = validateOptionalHttpUrl(
    payload.registration_link,
    'Registration link'
  );
  if (!linkCheck.ok) {
    return { success: false, message: linkCheck.error, error: linkCheck.error };
  }
  payload.registration_link = linkCheck.value;

  const removeThumb = formData.get('remove_thumbnail') === 'true';
  const existingImageUrl =
    (formData.get('existing_image_url') as string)?.trim() || null;
  let image_url: string | null = removeThumb ? null : existingImageUrl;

  const thumbFile = formData.get('thumbnail_file');
  if (thumbFile instanceof File && thumbFile.size > 0) {
    const uploadRes = await uploadImageToBucket(
      guard.db,
      'gallery-photos',
      thumbFile,
      `event-${payload.title}`
    );
    if (!uploadRes.ok) {
      return { success: false, message: uploadRes.error, error: uploadRes.error };
    }
    image_url = uploadRes.url;
  }

  if (isLocalSandboxActive()) {
    localUpdateEvent(id, { ...payload, image_url });
    revalidateAllSitePages();
    return {
      success: true,
      message: `[Localhost Sandbox] Event "${payload.title}" updated locally (live site untouched).`,
    };
  }

  const { error } = await guard.db
    .from('events')
    .update({ ...payload, image_url })
    .eq('id', id);
  if (error) {
    return {
      success: false,
      message: `Failed to update event: ${error.message}`,
      error: error.message,
    };
  }

  revalidateAllSitePages();
  return { success: true, message: `Event "${payload.title}" updated.` };
}

export async function updateEventStatus(
  id: string,
  status: EventStatus
): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  if (isLocalSandboxActive()) {
    localUpdateEvent(id, { status });
    revalidateAllSitePages();
    return {
      success: true,
      message: `[Localhost Sandbox] Status set to ${status} locally.`,
    };
  }

  const { error } = await guard.db
    .from('events')
    .update({ status })
    .eq('id', id);

  if (error) {
    return {
      success: false,
      message: `Failed to update status: ${error.message}`,
      error: error.message,
    };
  }

  revalidateAllSitePages();
  return { success: true, message: `Event status updated to ${status}.` };
}

export async function deleteEvent(id: string): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  if (isLocalSandboxActive()) {
    localDeleteEvent(id);
    revalidateAllSitePages();
    return {
      success: true,
      message: '[Localhost Sandbox] Event hidden locally (live site untouched).',
    };
  }

  const { error } = await guard.db.from('events').delete().eq('id', id);
  if (error) {
    return {
      success: false,
      message: `Failed to delete event: ${error.message}`,
      error: error.message,
    };
  }

  revalidateAllSitePages();
  return { success: true, message: 'Event deleted.' };
}

function parseTeamForm(formData: FormData, selfId?: string) {
  const name = (formData.get('name') as string)?.trim() || '';
  const role = (formData.get('role') as string)?.trim() || '';
  const bio = (formData.get('bio') as string)?.trim() || null;
  const photo_url = (formData.get('photo_url') as string)?.trim() || null;
  const course = (formData.get('course') as string)?.trim() || null;
  const member_email =
    (formData.get('member_email') as string)?.trim().toLowerCase() || null;
  const is_faculty =
    formData.get('is_faculty') === 'on' || formData.get('is_faculty') === 'true';
  const rawParentId = (formData.get('parent_id') as string)?.trim() || null;
  const parent_id =
    is_faculty || !rawParentId || rawParentId === selfId ? null : rawParentId;
  const orderRaw = Number(formData.get('order_index'));
  const order_index = Number.isFinite(orderRaw) ? orderRaw : 0;

  return {
    name,
    role,
    bio,
    photo_url,
    course,
    member_email,
    is_faculty,
    parent_id,
    order_index,
  };
}

export async function createTeamMember(
  _prevState: ActionResponse | null,
  formData: FormData
): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  const payload = parseTeamForm(formData);
  if (!payload.name || !payload.role) {
    return {
      success: false,
      message: 'Member name and role are required.',
      error: 'Missing required fields',
    };
  }

  const photoFile = formData.get('photo_file');
  if (photoFile instanceof File && photoFile.size > 0) {
    const uploadRes = await uploadMemberPhotoFile(
      guard.db,
      photoFile,
      payload.name
    );
    if (!uploadRes.ok) {
      return { success: false, message: uploadRes.error, error: uploadRes.error };
    }
    payload.photo_url = uploadRes.url;
  } else {
    const photoCheck = validateOptionalHttpUrl(payload.photo_url, 'Photo URL');
    if (!photoCheck.ok) {
      return { success: false, message: photoCheck.error, error: photoCheck.error };
    }
    payload.photo_url = photoCheck.value;
  }

  if (isLocalSandboxActive()) {
    localAddMember(payload);
    revalidateAllSitePages();
    return {
      success: true,
      message: `[Localhost Sandbox] Added "${payload.name}" locally (live site untouched).`,
    };
  }

  const { error } = await guard.db.from('team_members').insert(payload);
  if (error) {
    return {
      success: false,
      message: `Failed to add member: ${error.message}`,
      error: error.message,
    };
  }

  revalidateAllSitePages();
  return { success: true, message: `Added "${payload.name}" to team.` };
}

export async function updateTeamMember(
  _prevState: ActionResponse | null,
  formData: FormData
): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  const id = (formData.get('id') as string)?.trim();
  if (!id) {
    return { success: false, message: 'Missing member ID.', error: 'Missing ID' };
  }

  const payload = parseTeamForm(formData, id);
  if (!payload.name || !payload.role) {
    return {
      success: false,
      message: 'Member name and role are required.',
      error: 'Missing required fields',
    };
  }

  const photoFile = formData.get('photo_file');
  if (photoFile instanceof File && photoFile.size > 0) {
    const uploadRes = await uploadMemberPhotoFile(
      guard.db,
      photoFile,
      payload.name
    );
    if (!uploadRes.ok) {
      return { success: false, message: uploadRes.error, error: uploadRes.error };
    }
    payload.photo_url = uploadRes.url;
  } else {
    const photoCheck = validateOptionalHttpUrl(payload.photo_url, 'Photo URL');
    if (!photoCheck.ok) {
      return { success: false, message: photoCheck.error, error: photoCheck.error };
    }
    payload.photo_url = photoCheck.value;
  }

  if (isLocalSandboxActive()) {
    localUpdateMember(id, payload);
    revalidateAllSitePages();
    return {
      success: true,
      message: `[Localhost Sandbox] Updated "${payload.name}" locally (live site untouched).`,
    };
  }

  const { error } = await guard.db
    .from('team_members')
    .update(payload)
    .eq('id', id);

  if (error) {
    return {
      success: false,
      message: `Failed to update member: ${error.message}`,
      error: error.message,
    };
  }

  revalidateAllSitePages();
  return { success: true, message: `Updated "${payload.name}".` };
}

export async function deleteTeamMember(id: string): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  if (isLocalSandboxActive()) {
    localDeleteMember(id);
    revalidateAllSitePages();
    return {
      success: true,
      message: '[Localhost Sandbox] Team member removed locally (live site untouched).',
    };
  }

  const { error } = await guard.db.from('team_members').delete().eq('id', id);
  if (error) {
    return {
      success: false,
      message: `Failed to delete member: ${error.message}`,
      error: error.message,
    };
  }

  revalidateAllSitePages();
  return { success: true, message: 'Team member removed.' };
}

export async function reorderTeamMember(
  id: string,
  orderIndex: number
): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  const safeOrder = Math.max(0, Math.floor(orderIndex));
  if (isLocalSandboxActive()) {
    localUpdateMember(id, { order_index: safeOrder });
    revalidateAllSitePages();
    return {
      success: true,
      message: `[Localhost Sandbox] Display order updated to #${safeOrder} locally.`,
    };
  }

  const { error } = await guard.db
    .from('team_members')
    .update({ order_index: safeOrder })
    .eq('id', id);

  if (error) {
    return {
      success: false,
      message: `Failed to update order: ${error.message}`,
      error: error.message,
    };
  }

  revalidateAllSitePages();
  return { success: true, message: `Updated display order to #${safeOrder}.` };
}

export async function deleteRegistration(id: string): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  if (isLocalSandboxActive()) {
    localDeleteRegistration(id);
    revalidatePath('/admin');
    return {
      success: true,
      message: '[Localhost Sandbox] Registration removed locally.',
    };
  }

  const { error } = await guard.db.from('registrations').delete().eq('id', id);
  if (error) {
    return {
      success: false,
      message: `Failed to delete registration: ${error.message}`,
      error: error.message,
    };
  }

  revalidatePath('/admin');
  return { success: true, message: 'Registration deleted.' };
}

export async function deleteContactMessage(id: string): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  if (isLocalSandboxActive()) {
    localDeleteMessage(id);
    revalidatePath('/admin');
    return {
      success: true,
      message: '[Localhost Sandbox] Message removed locally.',
    };
  }

  const { error } = await guard.db
    .from('contact_submissions')
    .delete()
    .eq('id', id);

  if (error) {
    return {
      success: false,
      message: `Failed to delete message: ${error.message}`,
      error: error.message,
    };
  }

  revalidatePath('/admin');
  return { success: true, message: 'Message deleted.' };
}

// ==========================================
// Event Gallery Photos CRUD
// ==========================================

export async function createEventPhoto(
  _prevState: ActionResponse | null,
  formData: FormData
): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  const title = (formData.get('title') as string)?.trim() || '';
  const event_name = (formData.get('event_name') as string)?.trim() || null;
  const rawUrl = (formData.get('image_url') as string)?.trim() || null;
  const imageFile = formData.get('image_file');
  const caption = (formData.get('caption') as string)?.trim() || null;
  const taken_date = (formData.get('taken_date') as string)?.trim() || null;
  const orderRaw = Number(formData.get('order_index'));
  const order_index = Number.isFinite(orderRaw) ? orderRaw : 0;

  if (!title) {
    return {
      success: false,
      message: 'Photo title is required.',
      error: 'Missing title',
    };
  }

  let finalImageUrl: string | null = null;
  if (imageFile instanceof File && imageFile.size > 0) {
    const uploadRes = await uploadImageToBucket(
      guard.db,
      'gallery-photos',
      imageFile,
      title
    );
    if (!uploadRes.ok) {
      return { success: false, message: uploadRes.error, error: uploadRes.error };
    }
    finalImageUrl = uploadRes.url;
  } else if (rawUrl) {
    const urlCheck = validateOptionalHttpUrl(rawUrl, 'Image URL');
    if (!urlCheck.ok || !urlCheck.value) {
      return {
        success: false,
        message: !urlCheck.ok ? urlCheck.error : 'Valid Image URL is required.',
        error: 'Invalid URL',
      };
    }
    finalImageUrl = urlCheck.value;
  } else {
    return {
      success: false,
      message: 'Please upload an image file or provide an Image URL.',
      error: 'Missing image',
    };
  }

  if (isLocalSandboxActive()) {
    localAddPhoto({
      title,
      event_name,
      image_url: finalImageUrl,
      caption,
      taken_date,
      order_index,
    });
    revalidateAllSitePages();
    return {
      success: true,
      message: `[Localhost Sandbox] Added "${title}" locally (live site untouched).`,
    };
  }

  const { error } = await guard.db.from('event_photos').insert({
    title,
    event_name,
    image_url: finalImageUrl,
    caption,
    taken_date,
    order_index,
  });

  if (error) {
    return {
      success: false,
      message: `Failed to add photo: ${error.message}`,
      error: error.message,
    };
  }

  revalidateAllSitePages();
  return { success: true, message: `Added "${title}" to Event Gallery.` };
}

export async function deleteEventPhoto(id: string): Promise<ActionResponse> {
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  if (isLocalSandboxActive()) {
    localDeletePhoto(id);
    revalidateAllSitePages();
    return {
      success: true,
      message: '[Localhost Sandbox] Photo removed locally (live site untouched).',
    };
  }

  const { error } = await guard.db.from('event_photos').delete().eq('id', id);
  if (error) {
    return {
      success: false,
      message: `Failed to delete photo: ${error.message}`,
      error: error.message,
    };
  }

  revalidateAllSitePages();
  return { success: true, message: 'Photo removed from gallery.' };
}

export async function resetLocalSandboxAction(): Promise<ActionResponse> {
  if (!isLocalSandboxActive()) {
    return {
      success: false,
      message: 'Local sandbox is only available on localhost.',
      error: 'Not in local sandbox',
    };
  }
  const guard = await requireAdminAndDb();
  if (!guard.ok) return guard.response;

  resetLocalSandbox();
  revalidateAllSitePages();
  return {
    success: true,
    message: 'Cleared all local sandbox changes — now showing exact live site data.',
  };
}
