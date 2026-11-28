import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Lock, Unlock } from "lucide-react";
import { FeatherFan, criteria } from "../../components/domain/FeatherFan";
import { FeatherDivider } from "../../components/domain/FeatherDivider";
import { Badge, Card, Section } from "../../components/ui";
import { roleHome, useAuth } from "../../context/AuthContext";

function Contact({ open = false }) {
  const Icon = open ? Unlock : Lock;
  return <div className="sample-contact">
    <strong><Icon size={15} aria-hidden="true" />{open ? "Contact shared" : "Contact hidden"}</strong>
    <div aria-hidden={!open} className={open ? "contact-open" : "contact-hidden"}>
      <b>Ananya Rao</b><br />ananya@kaveri.example
    </div>
  </div>;
}

function PremiumSample() {
  return <div className="premium-sample">
    <div aria-hidden="true"><b>Kaveri ColdChain</b><br />Company profile</div>
    <Link to="/signup" state={{ role: "investor" }} aria-label="Upgrade by joining as an investor"><Lock size={14} aria-hidden="true" /> Upgrade</Link>
  </div>;
}

export function WhyFledge() {
  const [premium, setPremium] = useState(false);
  return <>
    <FeatherDivider from="primary-tint" to="white" />
    <Section innerClassName="feature-section">
      <h2 className="landing-heading">Why FLEDGE</h2>
      <div className="why-grid">
        <article className="why-score"><h3>Scores with reasons</h3><p>Each criterion has a score and a written explanation.</p>
          <div className="score-example"><span>Example · Kaveri ColdChain</span>
            {criteria.slice(0, 4).map(c => <div key={c.name} className="mini-score">
              <div><span>{c.name}</span><b>{c.score.toFixed(1)} / 10</b></div>
              <i aria-hidden="true"><s style={{ width: c.score * 10 + "%" }} /></i>
            </div>)}
          </div>
        </article>
        <article className="why-consent"><h3>Consent first</h3><Contact /></article>
        <article className="why-premium"><h3>Premium</h3><PremiumSample /></article>
        <article className="why-verified"><h3>Verified investors</h3><ul>{["Email verified", "Proof submitted", "Admin approved"].map(v => <li key={v}><Check size={14} />{v}</li>)}</ul></article>
        <article className="why-override"><h3>Admins can override</h3><button type="button" role="switch" aria-checked={premium} aria-label="Example category override, Normal to Premium" onClick={() => setPremium(v => !v)}>
          <i aria-hidden="true" /><span>Normal to Premium</span></button><p>Every change is logged.</p></article>
        <article className="why-seven"><strong aria-hidden="true">7</strong><h3>Seven criteria, one 100-point rubric, no black box</h3></article>
      </div>
    </Section>
  </>;
}

const steps = [
  ["The founder submits", "Kaveri ColdChain sends its completed startup profile for review."],
  ["The evaluation opens", "Seven weighted criteria produce a score of 77 out of 100, with a reason for each score."],
  ["An investor discovers the startup", "A verified investor on the free plan sees a locked Premium profile. A subscription unlocks the profile."],
  ["The founder accepts", "After the investor expresses interest and the founder accepts, both can see each other’s contact details."],
];

export function ScrollStory() {
  const list = useRef(null);
  const [active, setActive] = useState(0);
  const [sticky, setSticky] = useState(false);
  useEffect(() => {
    const media = matchMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)");
    const change = () => setSticky(media.matches && "IntersectionObserver" in window);
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (!sticky) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) setActive(Number(entry.target.dataset.step));
    }, { rootMargin: "-42% 0px -42% 0px" });
    for (const el of list.current.children) observer.observe(el);
    return () => observer.disconnect();
  }, [sticky]);
  return <Section tone="cream" innerClassName="feature-section">
    <div className="flex items-center gap-4"><h2 className="landing-heading">See it work</h2><Badge>Example</Badge></div>
    <div className={sticky ? "story sticky-story" : "story"}>
      <ol ref={list}>{steps.map(([title, body], i) => <li key={title} data-step={i} data-active={sticky && active === i}>
        <span className="story-number">{String(i + 1).padStart(2, "0")}</span><div><h3>{title}</h3><p>{body}</p></div>
      </li>)}</ol>
      {sticky && <div className="story-visual"><p><strong>Kaveri ColdChain</strong><span>Example · {active + 1} / 4</span></p>
        {active < 2 ? <FeatherFan key={active} scene={active ? "open" : "closed"} /> : active === 2 ? <PremiumSample /> : <Contact open />}
      </div>}
    </div>
  </Section>;
}

const demos = [
  ["Founder", "Review a startup evaluation.", "founder7@fledge.example"],
  ["Investor with Premium", "Explore the startup directory.", "investor1@fledge.example"],
  ["Admin", "Review verification and moderation.", import.meta.env.VITE_DEMO_ADMIN_EMAIL],
];

export function DemoAccess() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const password = import.meta.env.VITE_DEMO_PASSWORD;
  async function enter(label, email) {
    setBusy(label); setError("");
    try {
      const result = await login({ email, password });
      if (!result.user?.role) { setError(result.error?.message || "Could not open the demo. Try again."); return; }
      navigate(roleHome(result.user.role), { replace: true });
    } catch {
      setError("Could not reach the demo. Try again.");
    } finally { setBusy(null); }
  }
  return <Section tone="muted" innerClassName="feature-section">
    <h2 className="landing-heading">Try the demo</h2>
    {isAuthenticated && <p className="mt-3">Sign out to try a demo account.</p>}
    <div className="mt-6 grid gap-4 md:grid-cols-3">{demos.map(([label, description, email]) =>
      <Card key={label} className="p-5"><h3 className="font-semibold">{label}</h3><p className="mt-2 text-sm">{description}</p>
        <button className="demo-login" disabled={isAuthenticated || !!busy || !password || !email} onClick={() => enter(label, email)}>
          {!password || !email ? "Demo unavailable" : busy === label ? "Signing in…" : "Sign in as " + label} <ArrowRight size={15} />
        </button>
      </Card>)}</div>
    {error && <p role="alert" className="mt-4 text-risk-text">{error}</p>}
  </Section>;
}
