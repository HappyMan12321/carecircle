import Link from 'next/link';
import { ArrowUpRight, ArrowRight, Check, Heart, Shield, Users, CalendarDays } from 'lucide-react';
import { Logo, Safety } from '@/components/ui/primitives';
export default function Landing() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <Link href="/">
          <Logo />
        </Link>
        <nav aria-label="Public navigation">
          <Link href="/demo">Explore the demo</Link>
          <Link href="/login">Sign in</Link>
          <Link className="btn primary" href="/register">
            Start your circle <ArrowUpRight size={16} />
          </Link>
        </nav>
      </header>
      <main>
        <section className="landing-hero">
          <div className="landing-copy">
            <div className="eyebrow">
              <span className="tiny-dot" /> FOR THE PEOPLE WHO SHOW UP
            </div>
            <h1>
              Care is a team
              <br />
              effort<span className="serif">.</span>
              <br />
              <em>Find your circle.</em>
            </h1>
            <p>
              A thoughtful, private space to share the everyday responsibilities of caring for
              someone you love.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" href="/register">
                Bring your circle together <ArrowRight size={17} />
              </Link>
              <Link className="text-btn" href="/demo">
                Take a look around <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className="hero-trust">
              <Shield size={15} /> Private by design <span>·</span> Made for families <span>·</span>{' '}
              Free to get started
            </div>
          </div>
          <div className="hero-art" aria-label="An illustration of a family’s shared care circle">
            <span className="art-petal p1" />
            <span className="art-petal p2" />
            <span className="art-petal p3" />
            <span className="art-petal p4" />
            <div className="art-center">
              <Heart size={42} />
              <strong>
                At the heart
                <br />
                of your circle.
              </strong>
            </div>
            <div className="art-note note-top">
              <span className="mini-avatar">J</span>
              <span>
                <strong>Groceries? I’ve got it.</strong>
                <small>James claimed a task</small>
              </span>
              <Check size={17} />
            </div>
            <div className="art-note note-bottom">
              <span className="stat-icon lavender">
                <CalendarDays size={20} />
              </span>
              <span>
                <strong>A ride for tomorrow</strong>
                <small>One less thing to worry about.</small>
              </span>
            </div>
            <span className="art-spark">✳</span>
            <span className="art-caption">Small acts. Shared care.</span>
          </div>
        </section>
        <section className="landing-features">
          <div>
            <span className="eyebrow">LESS COORDINATING. MORE CONNECTING.</span>
            <h2>
              A little clarity makes
              <br />
              room for a lot of care.
            </h2>
          </div>
          <article>
            <Check size={23} />
            <h3>Know who’s doing what.</h3>
            <p>Shared tasks with clear ownership. Claim a responsibility or ask for a hand.</p>
          </article>
          <article>
            <Users size={24} />
            <h3>See where help is needed.</h3>
            <p>Spot unassigned tasks and missing rides before they slip through the cracks.</p>
          </article>
          <article>
            <Heart size={24} />
            <h3>Share the everyday.</h3>
            <p>A kind, neutral view of the week, with room for everyone’s contribution.</p>
          </article>
        </section>
        <section className="landing-features" aria-label="How CareCircle works">
          <div>
            <h2>From family chat to a shared plan.</h2>
          </div>
          <article>
            <h3>1. Create a circle</h3>
            <p>Name your shared space and the person you care for.</p>
          </article>
          <article>
            <h3>2. Invite your family</h3>
            <p>Create a private invitation link and share it with each person.</p>
          </article>
          <article>
            <h3>3. Share the work</h3>
            <p>Assign tasks, arrange rides and leave notes when things are done.</p>
          </article>
        </section>
        <section className="landing-bottom">
          <span aria-hidden="true">✳</span>
          <h2>You don’t have to do it all.</h2>
          <p>Start with the people who care.</p>
          <Link href="/register" className="btn primary">
            Create your care circle <ArrowRight size={16} />
          </Link>
        </section>
      </main>
      <footer className="landing-footer">
        <Logo small />
        <Safety />
        <span>Made for the everyday acts of love.</span>
      </footer>
    </div>
  );
}
