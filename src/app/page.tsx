import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, ArrowRight, Shield, CalendarDays, CheckSquare, Users } from 'lucide-react';
import { Logo, Safety } from '@/components/ui/primitives';
export default function Landing() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <Link href="/" aria-label="CareCircle home">
          <Logo />
        </Link>
        <nav aria-label="Public navigation">
          <Link href="#how-it-works" className="landing-how-link">
            How it works
          </Link>
          <Link href="/demo">Explore the demo</Link>
          <Link href="/login">Sign in</Link>
          <Link className="btn primary" href="/register">
            Create a circle <ArrowUpRight size={16} />
          </Link>
        </nav>
      </header>
      <main>
        <section className="landing-hero">
          <div className="landing-copy">
            <div className="eyebrow">A SHARED PLAN FOR EVERYDAY CARE</div>
            <h1>
              Care is a team effort.
              <br />
              <em>Give it a plan.</em>
            </h1>
            <div className="landing-lead">
              <p>
                The grocery run. The next appointment. A call to check in. Bring the people and the
                practical details together in one private care circle.
              </p>
              <div className="hero-actions">
                <Link className="btn primary" href="/register">
                  Start your care circle <ArrowRight size={18} />
                </Link>
                <Link className="text-btn" href="/demo">
                  See how it feels <ArrowUpRight size={16} />
                </Link>
              </div>
              <div className="hero-trust">
                <Shield size={16} /> Private to your circle. Simple to share.
              </div>
            </div>
          </div>
        </section>
        <section className="landing-product" aria-label="Inside CareCircle">
          <div className="product-window">
            <div className="product-window-bar">
              <span>ONE CIRCLE. A CLEARER DAY.</span>
              <Link href="/demo">
                Explore this fictional demo <ArrowUpRight size={16} />
              </Link>
            </div>
            <Link href="/demo" aria-label="Explore the CareCircle planner demo">
              <Image
                src="/images/planner-preview.png"
                alt="CareCircle’s planner showing fictional tasks, a shared schedule and responsibilities that need a hand."
                width={1440}
                height={1000}
                loading="eager"
                fetchPriority="high"
              />
            </Link>
          </div>
          <p>
            A real look inside the planner. All names and responsibilities shown here are fictional.
          </p>
        </section>
        <section className="product-intro" aria-label="What CareCircle helps with">
          <div>
            <span className="eyebrow">LESS CHASING. A CLEARER PLAN.</span>
            <h2>
              Keep the care.
              <br />
              Share the coordinating.
            </h2>
            <p>
              Everyone can see what’s happening, what’s covered, and where a little help would make
              a difference.
            </p>
          </div>
          <div className="product-principles">
            <article>
              <CheckSquare size={22} />
              <div>
                <h3>A name beside every responsibility.</h3>
                <p>
                  Assign a task, take one on, or ask for a hand. Leave notes and receipts when it’s
                  done.
                </p>
              </div>
              <span>01</span>
            </article>
            <article>
              <CalendarDays size={22} />
              <div>
                <h3>The dates. The details. The getting there.</h3>
                <p>Keep appointments, upcoming tasks, and completed care in one shared calendar.</p>
              </div>
              <span>02</span>
            </article>
            <article>
              <Users size={22} />
              <div>
                <h3>One circle, with room for everyone.</h3>
                <p>
                  Invite the people you trust. See their responsibilities and keep each other in the
                  loop.
                </p>
              </div>
              <span>03</span>
            </article>
          </div>
        </section>
        <section id="how-it-works" className="getting-started" aria-label="How CareCircle works">
          <div>
            <span className="eyebrow">START SMALL</span>
            <h2>
              From family chat
              <br />
              to a shared plan.
            </h2>
          </div>
          <ol>
            <li>
              <span>1</span>
              <div>
                <h3>Create your circle</h3>
                <p>Name your private space and the person you’re caring for.</p>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <h3>Bring your people in</h3>
                <p>Share a private invitation link with each family member or friend.</p>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <h3>Take the next small step</h3>
                <p>Add a responsibility, plan a visit, or offer a ride.</p>
              </div>
            </li>
          </ol>
        </section>
        <section className="landing-bottom">
          <span className="eyebrow">A LITTLE COORDINATION. A LOT OF CARE.</span>
          <h2>
            You don’t have to carry
            <br />
            all the details.
          </h2>
          <Link href="/register" className="btn primary">
            Create your care circle <ArrowRight size={18} />
          </Link>
          <Link href="/demo" className="landing-bottom-demo">
            Or explore the demo first
          </Link>
        </section>
      </main>
      <footer className="landing-footer">
        <Logo small />
        <Safety />
        <Link href="/help">
          Privacy & help <ArrowUpRight size={14} />
        </Link>
      </footer>
    </div>
  );
}
