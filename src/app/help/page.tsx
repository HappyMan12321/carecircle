import Link from 'next/link';
import { Logo, Safety } from '@/components/ui/primitives';
export default function Help() {
  return (
    <main className="standalone-page">
      <Link href="/">
        <Logo />
      </Link>
      <section className="panel padded help-panel">
        <h1>Privacy and help</h1>
        <h2>Who can see my circle?</h2>
        <p>
          Current members can view the circle’s tasks, appointments, updates, completion notes and
          attachments. Owners manage invitations and membership. Share sensitive information only
          when everyone in the circle should see it.
        </p>
        <h2>How do invitations work?</h2>
        <p>
          The owner creates a link and shares it directly. Invitation emails are not sent
          automatically. Links expire after seven days and require sign-in with the matching email
          address. Email ownership is not currently verified during sign-up, so share invitation
          links only with the intended person. Owners can review, replace or revoke pending
          invitations in Your circle.
        </p>
        <h2>Will reminders reach my phone?</h2>
        <p>
          Reminders appear in the notification bell while you use CareCircle. Email, SMS and push
          alerts are not enabled. While visible, the workspace checks for updates every 30 seconds
          and when you return to it. Check the last-updated status if your connection is unreliable.
        </p>
        <h2>Where are my files?</h2>
        <p>
          Open a completed task to upload, preview or download files. Only circle owners can
          permanently remove attachments. Downloads require sign-in and current circle access. Your
          circle can upload PDF, JPG, PNG, WebP and plain text files, up to 4 MB each.
        </p>
        <h2>How do I leave?</h2>
        <p>
          In Your circle, open Manage member beside your name. The only owner cannot leave. Leaving
          removes your access but does not erase shared care records or copies others have
          downloaded. Account deletion is not available in the app yet.
        </p>
        <h2>Can I take a copy of my information?</h2>
        <p>
          Settings offers a download of currently loaded circle data. It includes the latest 100
          activity updates; older updates can be read from Activity. Download attachments separately
          from completed tasks.
        </p>
        <h2>What does the calendar include?</h2>
        <p>
          Tasks appear on their due date; recorded completions appear on the date they were
          finished. Appointments remain scheduled visits, even after their date passes. Repeating
          tasks show only the next due occurrence. Dates follow your device’s time zone.
        </p>
        <Link className="btn primary" href="/dashboard">
          Back to your circle
        </Link>
        <Safety />
      </section>
    </main>
  );
}
