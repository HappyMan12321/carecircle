import { requireUser } from '@/lib/database/server';
import { AppError, databaseError, fail, ok } from '@/lib/errors';
import { uuidSchema } from '@/lib/validation/schemas';
import {
  MAX_FILE_BYTES,
  validateTaskFile,
  safeFileName,
  taskFileMime,
  validStoredFileName,
} from '@/features/circles/task-files';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ circleId: string; taskId: string; completionId: string }> };
async function handler(request: Request, context: Context) {
  try {
    if (request.method !== 'GET') {
      const origin = request.headers.get('origin');
      if (
        origin &&
        origin !== new URL(request.url).origin &&
        origin !== process.env.NEXT_PUBLIC_APP_URL
      )
        throw new AppError('FORBIDDEN', 'Request origin is not allowed.', 403);
    }
    const { db, user } = await requireUser();
    const { circleId, taskId, completionId } = await context.params;
    [circleId, taskId, completionId].forEach((id) => uuidSchema.parse(id));
    const { data: completion, error } = await db
      .from('task_completion_records')
      .select('id')
      .eq('id', completionId)
      .eq('task_id', taskId)
      .eq('circle_id', circleId)
      .maybeSingle();
    databaseError(error);
    if (!completion) throw new AppError('NOT_FOUND', 'Completion unavailable.', 404);
    const prefix = `${circleId}/${taskId}/${completionId}`;
    const bucket = db.storage.from('task-files');
    if (request.method === 'GET') {
      const name = new URL(request.url).searchParams.get('name');
      if (name) {
        if (!validStoredFileName(name)) throw new AppError('NOT_FOUND', 'File unavailable.', 404);
        const result = await bucket.download(`${prefix}/${name}`);
        databaseError(result.error);
        if (!result.data) throw new AppError('NOT_FOUND', 'File unavailable.', 404);
        const preview = new URL(request.url).searchParams.get('preview') === '1';
        const mime = taskFileMime(name);
        if (preview && !mime)
          throw new AppError('UNSUPPORTED_FILE', 'Download this file to view it.', 415);
        return new Response(result.data, {
          headers: {
            'Content-Type': preview ? mime! : 'application/octet-stream',
            'Content-Disposition': `${preview ? 'inline' : 'attachment'}; filename="${name.slice(37)}"`,
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy':
              "default-src 'none'; frame-ancestors 'self'; base-uri 'none'",
            'Referrer-Policy': 'no-referrer',
          },
        });
      }
      const result = await bucket.list(prefix, {
        limit: 100,
        sortBy: { column: 'created_at', order: 'desc' },
      });
      databaseError(result.error);
      return ok(
        (result.data || []).map((f) => ({
          name: f.name,
          label: f.name.slice(37),
          size: f.metadata?.size,
        })),
      );
    }
    const { data: member, error: memberError } = await db
      .from('circle_members')
      .select('role')
      .eq('circle_id', circleId)
      .eq('user_id', user.id)
      .single();
    databaseError(memberError);
    if (request.method === 'DELETE') {
      if (member?.role !== 'owner')
        throw new AppError('FORBIDDEN', 'Only a circle owner can remove attachments.', 403);
      const name = new URL(request.url).searchParams.get('name');
      if (!name || !validStoredFileName(name))
        throw new AppError('NOT_FOUND', 'File unavailable.', 404);
      const result = await bucket.remove([`${prefix}/${name}`]);
      databaseError(result.error);
      if (!result.data?.length)
        throw new AppError(
          'REMOVE_FAILED',
          'The file could not be removed. Refresh and try again.',
          409,
        );
      return ok({ removed: true });
    }
    const { data: task, error: taskError } = await db
      .from('tasks')
      .select('assigned_to')
      .eq('id', taskId)
      .eq('circle_id', circleId)
      .single();
    databaseError(taskError);
    if (member?.role !== 'owner' && task?.assigned_to !== user.id)
      throw new AppError(
        'FORBIDDEN',
        'Only the assigned member or circle owner can attach files.',
        403,
      );
    const reader = request.body?.getReader();
    if (!reader) throw new AppError('INVALID_FILE', 'Choose a file.');
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_FILE_BYTES + 65536) {
        await reader.cancel();
        throw new AppError('PAYLOAD_TOO_LARGE', 'Choose a file smaller than 4 MB.', 413);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const form = await new Response(bytes, {
      headers: { 'Content-Type': request.headers.get('content-type') || '' },
    }).formData();
    const file = form.get('file');
    if (!(file instanceof File)) throw new AppError('INVALID_FILE', 'Choose a file.');
    const problem = validateTaskFile(file);
    if (problem) throw new AppError('INVALID_FILE', problem);
    const name = `${crypto.randomUUID()}_${safeFileName(file.name)}`;
    const result = await bucket.upload(`${prefix}/${name}`, file, {
      contentType: file.type,
      upsert: false,
    });
    databaseError(result.error);
    return ok({ uploaded: true });
  } catch (error) {
    return fail(error);
  }
}
export { handler as GET, handler as POST, handler as DELETE };
