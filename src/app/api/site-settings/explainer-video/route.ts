import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin, requireAuth } from '@/lib/api/auth';
import { errorResponse, parseJsonBody } from '@/lib/api/validate';
import { SITE_SETTINGS_ID } from '@/lib/currency/constants';
import { logger } from '@/lib/logger';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getYouTubeVideoId, isYouTubeVideoId } from '@/lib/youtube';

const BUCKET = 'sanad-public-settings';
const FILE = 'explainer-video.json';
const settingsSchema = z.object({
  url: z.string().trim().max(2048)
    .refine((url) => getYouTubeVideoId(url) !== null, 'Invalid YouTube video URL')
    .transform(getYouTubeVideoId)
    .nullable(),
});

export async function GET() {
  try {
    const storage = createServiceRoleClient().storage;
    const { data, error } = await storage.from(BUCKET).download(FILE);
    if (error && error.status !== 404 && error.statusCode !== '404') throw error;

    const stored = data ? JSON.parse(await data.text()) : null;
    const videoId = isYouTubeVideoId(stored?.videoId) ? stored.videoId : null;
    return NextResponse.json({ videoId }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    logger.error('Failed to read explainer video setting', error as Error);
    return errorResponse('Failed to read explainer video setting', 500);
  }
}

export async function PATCH(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const auth = await requireAuth(supabase);
  if ('response' in auth) return auth.response;

  const admin = await requireAdmin(supabase, auth.user);
  if ('response' in admin) return admin.response;

  const parsed = await parseJsonBody(request, settingsSchema);
  if ('response' in parsed) return parsed.response;

  const videoId = parsed.data.url;
  try {
    const storage = createServiceRoleClient().storage;
    const { error: bucketError } = await storage.getBucket(BUCKET);
    if (bucketError) {
      if (bucketError.status !== 404 && bucketError.statusCode !== '404') throw bucketError;

      const { error: createError } = await storage.createBucket(BUCKET, {
        public: false,
        allowedMimeTypes: ['application/json'],
        fileSizeLimit: 1024,
      });
      if (createError && createError.status !== 409 && createError.statusCode !== '409') {
        // Some storage deployments return a legacy status for a concurrent create.
        const { error: lookupError } = await storage.getBucket(BUCKET);
        if (lookupError) throw createError;
      }
    }

    const { error } = await storage.from(BUCKET).upload(FILE, JSON.stringify({ videoId }), {
      contentType: 'application/json',
      cacheControl: '0',
      upsert: true,
    });
    if (error) throw error;
  } catch (error) {
    logger.error('Failed to save explainer video setting', error as Error);
    return errorResponse('Failed to save explainer video setting', 500);
  }

  const { error: auditError } = await supabase.from('audit_logs').insert({
    admin_id: auth.user.id,
    action: 'explainer_video_updated',
    entity_type: 'site_settings',
    entity_id: SITE_SETTINGS_ID,
    metadata: { videoId },
  });
  if (auditError) logger.warn('Failed to audit explainer video setting change', { code: auditError.code });

  return NextResponse.json({ videoId });
}
