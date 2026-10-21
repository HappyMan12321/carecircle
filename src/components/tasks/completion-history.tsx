'use client';
import { useDraft } from '@/components/draft-protection';
import { useEffect, useRef, useState } from 'react';
import { Paperclip, RotateCcw, Upload, Eye, Trash2 } from 'lucide-react';
import type { CircleData, Completion, Task } from '@/types/domain';
import { formatDate, type Mutation } from '@/components/ui/primitives';
import { api } from '@/lib/api';
import { AttachmentPreview } from './attachment-preview';
import { TASK_FILE_ACCEPT, validateTaskFile } from '@/features/circles/task-files';
type TaskFile = { name: string; label: string; size?: number; data?: string };
export function CompletionHistory({
  data,
  task,
  editable,
  mutate,
  demo,
}: {
  data: CircleData;
  task: Task;
  editable: boolean;
  mutate: Mutation;
  demo: boolean;
}) {
  const completions = data.completions
    .filter((c) => c.task_id === task.id)
    .sort((a, b) => b.completed_at.localeCompare(a.completed_at));
  return (
    <section className="completion-history" aria-label="Completion history">
      <h3>Completion notes & files</h3>
      <p>Keep a short update or receipt with each completed task.</p>
      {!completions.length && <p className="muted">Complete this task to add notes and files.</p>}
      {completions.map((completion) => (
        <CompletionEntry
          key={completion.id || completion.completed_at}
          completion={completion}
          data={data}
          task={task}
          editable={editable}
          latest={
            !completion.undone_at && completions.find((c) => !c.undone_at)?.id === completion.id
          }
          mutate={mutate}
          demo={demo}
        />
      ))}
    </section>
  );
}
function CompletionEntry({
  completion,
  data,
  task,
  editable,
  latest,
  mutate,
  demo,
}: {
  completion: Completion;
  data: CircleData;
  task: Task;
  editable: boolean;
  latest: boolean;
  mutate: Mutation;
  demo: boolean;
}) {
  const draft = useDraft();
  const [notes, setNotes] = useState(completion.notes || '');
  const [files, setFiles] = useState<TaskFile[]>([]);
  const [preview, setPreview] = useState<TaskFile | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const base = `circles/${data.circle.id}/tasks/${task.id}/completions/${completion.id}/files`;
  useEffect(() => {
    let current = true;
    if (demo) {
      const timer = setTimeout(
        () =>
          setFiles(JSON.parse(localStorage.getItem(`carecircle-files-${completion.id}`) || '[]')),
        0,
      );
      return () => clearTimeout(timer);
    }
    if (!completion.id) return;
    api<TaskFile[]>(base)
      .then((v) => {
        if (current) setFiles(v);
      })
      .catch(() => {
        if (current) setError('Files could not be loaded. Reopen this task to try again.');
      });
    return () => {
      current = false;
    };
  }, [base, completion.id, demo]);
  async function run(action: () => Promise<void>, message: string) {
    setBusy(true);
    setError('');
    setSaved('');
    try {
      await action();
      setSaved(message);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  const person =
    data.members.find((m) => m.user_id === completion.completed_by)?.profiles.display_name ||
    'Former member';
  return (
    <article className="completion-entry">
      <p>
        <strong>
          {completion.undone_at ? 'Completion undone · originally completed by' : 'Completed by'}{' '}
          {person}
        </strong>
        <br />
        {formatDate(completion.completed_at, { dateStyle: 'medium', timeStyle: 'short' })}
      </p>
      {completion.occurrence_due_at && (
        <p className="muted">
          Task due{' '}
          {formatDate(completion.occurrence_due_at, { dateStyle: 'medium', timeStyle: 'short' })}
        </p>
      )}
      {editable ? (
        <form
          onChange={draft.changed}
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await mutate(`completions/${completion.id}`, 'PATCH', { notes });
              draft.saved();
            }, 'Notes saved.');
          }}
        >
          <label>
            Completion notes
            <textarea
              aria-label="Completion notes"
              maxLength={4000}
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What was done? Anything your circle should know?"
            />
          </label>
          <button className="btn secondary" disabled={busy || !completion.id}>
            {busy ? 'Saving…' : 'Save notes'}
          </button>
        </form>
      ) : (
        <p className="completion-notes">{completion.notes || 'No completion notes yet.'}</p>
      )}
      <ul className="file-list">
        {files.map((file) => (
          <li key={file.name}>
            <Paperclip size={16} aria-hidden="true" />
            <strong className="attachment-name">{file.label}</strong>
            {file.size != null && <span>{Math.max(1, Math.round(file.size / 1024))} KB</span>}
            <div className="attachment-actions">
              <button
                type="button"
                className="btn secondary"
                aria-label={`Preview ${file.label}`}
                onClick={() => setPreview(file)}
              >
                <Eye size={16} aria-hidden="true" />
                Preview
              </button>
              <a
                className="btn secondary"
                aria-label={`Download ${file.label}`}
                href={demo ? file.data : `/api/${base}?name=${encodeURIComponent(file.name)}`}
                download={file.label}
              >
                Download
              </a>
              {data.role === 'owner' && (
                <button
                  type="button"
                  className="btn secondary danger"
                  aria-label={`Remove ${file.label}`}
                  disabled={busy}
                  onClick={() => {
                    if (!confirm(`Permanently remove ${file.label}? This cannot be undone.`))
                      return;
                    void run(async () => {
                      if (demo) {
                        const stored: TaskFile[] = JSON.parse(
                          localStorage.getItem(`carecircle-files-${completion.id}`) || '[]',
                        );
                        const updated = stored.filter((item) => item.name !== file.name);
                        localStorage.setItem(
                          `carecircle-files-${completion.id}`,
                          JSON.stringify(updated),
                        );
                      } else await api(`${base}?name=${encodeURIComponent(file.name)}`, 'DELETE');
                      setFiles((previous) => previous.filter((item) => item.name !== file.name));
                      if (preview?.name === file.name) setPreview(null);
                    }, 'Attachment removed.');
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  Remove
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {files.length > 0 && (
        <p className="muted">
          Circle members can preview and download. Only circle owners can remove attachments.
        </p>
      )}
      {preview && (
        <AttachmentPreview
          key={preview.name}
          name={preview.label}
          source={
            demo
              ? preview.data || ''
              : `/api/${base}?name=${encodeURIComponent(preview.name)}&preview=1`
          }
          onClose={() => setPreview(null)}
        />
      )}
      {editable && (
        <div className="attachment-control">
          <button
            type="button"
            className="btn secondary"
            disabled={busy || !completion.id}
            onClick={() => input.current?.click()}
          >
            <Upload size={18} aria-hidden="true" /> Upload file
          </button>
          <input
            ref={input}
            type="file"
            aria-label="Attach a file"
            hidden
            accept={TASK_FILE_ACCEPT}
            disabled={busy || !completion.id}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const problem = validateTaskFile(file);
              if (problem) {
                setError(problem);
                e.target.value = '';
                return;
              }
              void run(async () => {
                if (demo) {
                  if (file.size > 512 * 1024)
                    throw new Error(
                      'Demo files must be smaller than 512 KB. Your private circle supports 4 MB.',
                    );
                  const encoded = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result));
                    reader.onerror = () => reject(new Error('Unable to read file.'));
                    reader.readAsDataURL(file);
                  });
                  const updated = [
                    ...files,
                    {
                      name: crypto.randomUUID(),
                      label: file.name,
                      size: file.size,
                      data: encoded,
                    },
                  ];
                  localStorage.setItem(
                    `carecircle-files-${completion.id}`,
                    JSON.stringify(updated),
                  );
                  setFiles(updated);
                } else {
                  const body = new FormData();
                  body.append('file', file);
                  const response = await fetch(`/api/${base}`, { method: 'POST', body });
                  const result = await response.json();
                  if (!response.ok || result.error)
                    throw new Error(result.error?.message || 'Unable to upload.');
                  setFiles(await api<TaskFile[]>(base));
                }
                if (input.current) input.current.value = '';
              }, 'File attached.');
            }}
          />
          <small>PDF, JPG, PNG, WebP or text · up to 4 MB each. Visible to your circle only.</small>
        </div>
      )}
      {editable && latest && (
        <button
          className="btn secondary reopen-button"
          disabled={busy || !completion.id}
          onClick={() =>
            void run(async () => {
              await mutate(`completions/${completion.id}/undo`, 'POST', {});
            }, 'Task marked incomplete.')
          }
        >
          <RotateCcw size={16} /> Mark incomplete
          {task.recurrence !== 'none' ? ' (restore previous due date)' : ''}
        </button>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {saved && <p role="status">{saved}</p>}
    </article>
  );
}
