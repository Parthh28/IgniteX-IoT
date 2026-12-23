'use server';

import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { isLocalSandboxActive, localAddRegistration } from '@/lib/local-sandbox';
import { ActionResponse } from '@/lib/types';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function submitRegistration(
  _prevState: ActionResponse | null,
  formData: FormData
): Promise<ActionResponse> {
  try {
    const event_id = (formData.get('event_id') as string)?.trim() || '';
    const full_name = (formData.get('full_name') as string)?.trim() || '';
    const email = (formData.get('email') as string)?.trim()?.toLowerCase() || '';
    const roll_number = (formData.get('roll_number') as string)?.trim() || '';
    const phone = (formData.get('phone') as string)?.trim() || null;
    const branch = (formData.get('branch') as string)?.trim() || null;
    const semester = (formData.get('semester') as string)?.trim() || null;

    if (!event_id || !UUID_REGEX.test(event_id)) {
      return {
        success: false,
        message: 'Invalid event selection.',
        error: 'Invalid event ID.',
      };
    }

    if (full_name.length < 2 || full_name.length > 120) {
      return {
        success: false,
        message: 'Full name must be between 2 and 120 characters.',
        error: 'Invalid full name.',
      };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || email.length > 160 || !emailRegex.test(email)) {
      return {
        success: false,
        message: 'Please enter a valid email address.',
        error: 'Invalid email format.',
      };
    }

    if (!roll_number || roll_number.length > 60) {
      return {
        success: false,
        message: 'Please provide a valid student roll number or SRN (max 60 characters).',
        error: 'Invalid roll number.',
      };
    }

    if (phone && phone.length > 30) {
      return {
        success: false,
        message: 'Phone number is too long.',
        error: 'Invalid phone.',
      };
    }

    if (branch && branch.length > 80) {
      return {
        success: false,
        message: 'Branch name is too long.',
        error: 'Invalid branch.',
      };
    }

    if (semester && semester.length > 40) {
      return {
        success: false,
        message: 'Semester value is too long.',
        error: 'Invalid semester.',
      };
    }

    if (!isSupabaseConfigured()) {
      return {
        success: false,
        message: 'Registration database is not connected yet. Please try again later.',
        error: 'Supabase not configured.',
      };
    }

    if (isLocalSandboxActive()) {
      localAddRegistration({
        event_id,
        full_name,
        email,
        roll_number,
        phone,
        branch,
        semester,
      });
      return {
        success: true,
        message:
          '[Localhost Sandbox] Registration recorded locally (live database untouched).',
      };
    }

    const supabase = await createClient();

    // Verify event exists and is still accepting registrations
    const { data: targetEvent, error: eventErr } = await supabase
      .from('events')
      .select('id, status')
      .eq('id', event_id)
      .maybeSingle();

    if (eventErr || !targetEvent) {
      return {
        success: false,
        message: 'This event could not be found.',
        error: 'Event not found.',
      };
    }

    if (targetEvent.status === 'closed') {
      return {
        success: false,
        message: 'Registration for this event is closed.',
        error: 'Event closed.',
      };
    }

    const { error: insertError } = await supabase
      .from('registrations')
      .insert({
        event_id,
        full_name,
        email,
        roll_number,
        phone,
        branch,
        semester,
      });

    if (insertError) {
      if (insertError.code === '23505') {
        return {
          success: false,
          message: 'You have already registered for this event with this email.',
          error: 'Duplicate registration detected.',
        };
      }
      console.error('Registration insertion error:', insertError);
      return {
        success: false,
        message: 'Failed to record registration. Please try again.',
        error: insertError.message,
      };
    }

    return {
      success: true,
      message: 'Registration confirmed! We look forward to seeing you at the event.',
    };
  } catch (err) {
    console.error('Unexpected registration error:', err);
    return {
      success: false,
      message: 'An unexpected error occurred. Please try again later.',
      error: err instanceof Error ? err.message : 'Unknown error',
    };
  }
}
