"use client";
import { useEffect, useRef, useState, FormEvent } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Users,
  Building2,
  QrCode,
  ScanLine,
  Home,
  Contact,
  LayoutDashboard,
  Utensils,
  Gift,
  CheckCircle2,
  LogOut,
  Search,
  Plus,
  Download,
  Upload,
  ChevronRight,
  X,
  Menu,
  Bell,
  BarChart3,
  Calendar,
  Edit3,
  Trash2,
  Mail,
  Phone,
  ExternalLink,
  Check,
  RefreshCw,
  Award,
  GraduationCap,
  Wine,
} from "lucide-react";
import QRCode from "qrcode";
import { downloadBadge } from "./badge-download";
import { api } from "./api";
type Row = Record<string, any>;
const PARTICIPANT_ROLES = [
  "delegate",
  "exhibitor",
  "sponsor",
  "organising_committee",
  "speaker",
];
const ROLE_LABELS: Row = {
  delegate: "Delegate",
  exhibitor: "Exhibitor",
  sponsor: "Sponsor",
  organising_committee: "Organising Committee",
  speaker: "Speaker",
};
const PURPOSE_META: Row = {
  registration: {
    ready: "Ready to check in",
    already: "Already checked in",
    action: "Mark as checked in",
    done: "Checked in successfully",
    field: "registered_event",
    label: "the main event",
  },
  food: {
    ready: "Eligible for primary meal",
    already: "Meal already collected",
    action: "Mark as Collected",
    done: "Collection recorded",
  },
  gift: {
    ready: "Eligible for gift",
    already: "Gift already collected",
    action: "Mark as Collected",
    done: "Collection recorded",
  },
  masterclass: {
    ready: "Eligible for the masterclass",
    already: "Already checked in for the masterclass",
    action: "Mark as checked in",
    done: "Checked in successfully",
    field: "registered_masterclass",
    label: "the masterclass",
  },
  dinner: {
    ready: "Eligible for the networking dinner",
    already: "Already checked in for the networking dinner",
    action: "Mark as checked in",
    done: "Checked in successfully",
    field: "registered_dinner",
    label: "the networking dinner",
  },
};
const names: Row = {
  home: "Home",
  exhibitors: "Exhibitors",
  scan: "Scan QR",
  contacts: "My Contacts",
  badge: "My Badge",
  menu: "Menu",
  dashboard: "Dashboard",
  participants: "Participants",
  delegates: "Delegates",
  members: "Exhibitors",
  companies: "Exhibitors",
  sponsors: "Sponsors",
  registration: "Registration",
  food: "Food",
  gift: "Gifting",
  masterclass: "Masterclass",
  dinner: "Networking Dinner",
  networking: "Networking",
  engagement: "Engagement",
  analytics: "Analytics",
  directory: "Delegate Directory",
  activity: "My Event Activity",
  event: "Event Information",
  profile: "My Profile",
  company: "Company Profile",
  polls: "Polls",
};
const icons: Row = {
  home: Home,
  exhibitors: Building2,
  scan: ScanLine,
  contacts: Contact,
  badge: QrCode,
  menu: Menu,
  dashboard: LayoutDashboard,
  participants: Users,
  delegates: Users,
  members: Users,
  companies: Building2,
  sponsors: Award,
  registration: CheckCircle2,
  food: Utensils,
  gift: Gift,
  masterclass: GraduationCap,
  dinner: Wine,
  networking: Contact,
  engagement: Calendar,
  analytics: BarChart3,
};
const blank: Row = {
  first_name: "",
  last_name: "",
  email: "",
  participant_type: "delegate",
  phone: "",
  designation: "",
  organisation: "",
  linkedin_url: "",
  profile_image: "",
  category: "",
  booth_number: "",
  sponsor_tier: "",
  company_id: null,
  asli_member: false,
  registered_event: true,
  registered_masterclass: false,
  registered_dinner: false,
  directory_opt_in: false,
  active: true,
};
const blankCompany: Row = {
  company_name: "",
  logo: "",
  description: "",
  website: "",
  linkedin_url: "",
  booth_number: "",
  is_exhibitor: true,
  is_sponsor: false,
  services: [],
};
function Brand() {
  return (
    <div className="brand">
      <img
        className="event-logo"
        src="/asli-ageing-fest.png"
        alt="ASLI Ageing Fest Chennai — 28 & 29 Sep 2026"
      />
      <div>
        <b>ASLI Ageing Fest</b>
        <small>CHENNAI</small>
      </div>
    </div>
  );
}
function Avatar({ p, large = false }: { p: Row; large?: boolean }) {
  return p.profile_image ? (
    <img
      className={"avatar " + (large ? "large" : "")}
      src={p.profile_image}
      alt=""
    />
  ) : (
    <span className={"avatar " + (large ? "large" : "")}>
      {p.first_name?.[0]}
      {p.last_name?.[0]}
    </span>
  );
}
function DateText({ value }: { value: string }) {
  return (
    <>
      {new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })}
    </>
  );
}
export default function App() {
  const [me, setMe] = useState<Row | null>(null),
    [ready, setReady] = useState(false),
    [demo, setDemo] = useState<Row | null>(null),
    [staffLogin, setStaffLogin] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [page, setPage] = useState("home"),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api("/auth/me")
      .then((u) => {
        setMe(u);
        setPage(
          u.role === "admin"
            ? "dashboard"
            : u.role === "operations"
              ? "operations"
              : "home",
        );
      })
      .catch(() => {})
      .finally(() => setReady(true));
    api("/auth/demo")
      .then(setDemo)
      .catch(() => {});
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  const go = (p: string) => {
    setPage(p);
    setError("");
    setNotice("");
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  async function login(e: FormEvent) {
    e.preventDefault();
    await run(async () => {
      await api("/auth/login", "POST", { email, password, staff: staffLogin });
      const u = await api("/auth/me");
      setMe(u);
      go(
        u.role === "admin"
          ? "dashboard"
          : u.role === "operations"
            ? "operations"
            : "home",
      );
    });
  }
  if (!ready)
    return (
      <div className="loading">
        <Brand />
        <p>Opening your event companion…</p>
      </div>
    );
  if (!me)
    return (
      <div className="login">
        <header>
          <Brand />
          <button
            className="text-btn"
            onClick={() => {
              setStaffLogin(!staffLogin);
              setError("");
            }}
          >
            {staffLogin ? "Attendee access" : "Event Team"}{" "}
            <ArrowUpRight size={16} />
          </button>
        </header>
        <main className="login-main">
          <div className="eyebrow">CONNECT. SHARE. REIMAGINE.</div>
          <h1>
            Good conversations.
            <br />
            <em>Lasting connections.</em>
          </h1>
          <p className="intro">
            Your companion for the ASLI Ageing Fest Chennai.
          </p>
          <form className="login-card" onSubmit={login}>
            <span className="section-label">
              {staffLogin ? "EVENT TEAM ACCESS" : "WELCOME TO ASLI AGEING FEST"}
            </span>
            <h2>
              {staffLogin
                ? "Sign in to your workspace"
                : "Enter your registered email"}
            </h2>
            <p>
              {staffLogin
                ? "Manage the event and keep every counter moving."
                : "Your badge, your network, and your event—all in one place."}
            </p>
            <label>
              Email address
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@organisation.com"
                autoComplete="email"
              />
            </label>
            {staffLogin && (
              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </label>
            )}
            {error && (
              <div role="alert" className="error">
                {error}
              </div>
            )}
            <button disabled={busy} className="primary wide">
              {busy ? "Signing in…" : "Continue"}
              <ArrowRight size={18} />
            </button>
            {!staffLogin && (
              <small>Use the email provided during registration.</small>
            )}
          </form>
          {demo && (
            <div className="demo">
              <b>DEMONSTRATION ACCESS</b>
              {staffLogin ? (
                <>
                  <button
                    onClick={() => {
                      setEmail(demo.admin.email);
                      setPassword(demo.admin.password);
                    }}
                  >
                    Admin · {demo.admin.email} / {demo.admin.password}
                  </button>
                  <button
                    onClick={() => {
                      setEmail(demo.operations.email);
                      setPassword(demo.operations.password);
                    }}
                  >
                    Operations · {demo.operations.email} /{" "}
                    {demo.operations.password}
                  </button>
                </>
              ) : (
                <>
                  <button onClick={() => setEmail(demo.delegate)}>
                    Delegate · {demo.delegate}
                  </button>
                  <button onClick={() => setEmail(demo.exhibitor)}>
                    Exhibitor · {demo.exhibitor}
                  </button>
                  <button onClick={() => setEmail(demo.sponsor)}>
                    Sponsor · {demo.sponsor}
                  </button>
                  <button
                    onClick={() => setEmail(demo.organising_committee)}
                  >
                    Organising Committee · {demo.organising_committee}
                  </button>
                  <button onClick={() => setEmail(demo.speaker)}>
                    Speaker · {demo.speaker}
                  </button>
                </>
              )}
            </div>
          )}
        </main>
        <footer>
          ASSOCIATION OF SENIOR LIVING INDIA{" "}
          <span>Built for meaningful connections</span>
        </footer>
      </div>
    );
  return (
    <Workspace
      {...{ me, setMe, page, go, run, error, notice, setNotice, busy }}
    />
  );
}
function Workspace({
  me,
  setMe,
  page,
  go,
  run,
  error,
  notice,
  setNotice,
  busy,
}: any) {
  const team = ["admin", "operations"].includes(me.role),
    admin = me.role === "admin";
  const nav = admin
    ? [
        "dashboard",
        "delegates",
        "companies",
        "sponsors",
        "registration",
        "food",
        "gift",
        "masterclass",
        "dinner",
        "engagement",
        "analytics",
      ]
    : team
      ? ["registration", "food", "gift", "masterclass", "dinner"]
      : [
          "home",
          "exhibitors",
          "sponsors",
          "scan",
          "contacts",
          "badge",
          "menu",
        ];
  return (
    <div className={"shell " + (team ? "team" : "attendee")}>
      <aside>
        <Brand />
        <div className="section-label">
          {team ? "EVENT WORKSPACE" : "YOUR AGEING FEST"}
        </div>
        <nav>
          {nav.map((n) => {
            const Icon = icons[n] || Menu;
            return (
              <button
                className={page === n ? "selected" : ""}
                key={n}
                onClick={() => go(n)}
              >
                <Icon size={19} />
                {names[n]}
              </button>
            );
          })}
        </nav>
        <div className="aside-bottom">
          <span className="role">{me.role}</span>
          <button
            className="text-btn"
            onClick={() =>
              run(async () => {
                await api("/auth/logout", "POST");
                setMe(null);
              })
            }
          >
            <LogOut size={16} /> Switch account
          </button>
        </div>
      </aside>
      <div className="main-wrap">
        <header className="topbar">
          <span className="crumb">
            ASLI Ageing Fest Chennai <span>/</span>{" "}
            {names[page] || "Operations"}
          </span>
          <div className="mobile-brand">
            <Brand />
          </div>
          <button className="account" onClick={() => !team && go("badge")}>
            {team ? (
              <span className="avatar">{admin ? "AD" : "OP"}</span>
            ) : (
              <Avatar p={me.profile} />
            )}
            <span>
              {team
                ? admin
                  ? "Administrator"
                  : "Event operations"
                : me.profile.first_name}
              <small>{team ? "Event team" : me.profile.organisation}</small>
            </span>
          </button>
        </header>
        {team && (
          <nav className="team-mobile-nav" aria-label="Event team navigation">
            {nav.map((n) => (
              <button
                key={n}
                className={page === n ? "selected" : ""}
                onClick={() => go(n)}
              >
                {names[n]}
              </button>
            ))}
            <button
              onClick={() =>
                run(async () => {
                  await api("/auth/logout", "POST");
                  setMe(null);
                })
              }
            >
              Logout
            </button>
          </nav>
        )}
        <main className="workspace">
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          {notice && (
            <div role="status" className="notice">
              {notice}
            </div>
          )}
          <Content
            {...{ me, setMe, page, go, run, setNotice, busy, team, admin }}
          />
        </main>
      </div>
      {!team && (
        <nav className="bottom-nav">
          {nav.map((n) => {
            const Icon = icons[n] || Menu;
            return (
              <button
                key={n}
                className={page === n ? "selected" : ""}
                onClick={() => go(n)}
              >
                <Icon size={21} />
                <span>
                  {n === "contacts"
                    ? "Contacts"
                    : n === "badge"
                      ? "Badge"
                      : n === "scan"
                        ? "Scan"
                        : names[n]}
                </span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
function Heading({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        <div className="eyebrow">{eyebrow || "ASLI AGEING FEST CHENNAI"}</div>
        <h1>{title}</h1>
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}
function Content(props: any) {
  const { page } = props;
  return <ContentView key={page} {...props} />;
}
function ContentView(props: any) {
  const { me, setMe, page, go, run, setNotice, busy, team, admin } = props;
  if (["dashboard", "analytics"].includes(page))
    return <Dashboard {...props} />;
  if (["participants", "delegates", "members", "directory"].includes(page))
    return <Participants {...props} />;
  if (["companies", "exhibitors", "sponsors", "company"].includes(page))
    return <Companies {...props} />;
  if (
    ["registration", "food", "gift", "masterclass", "dinner", "scan"].includes(
      page,
    )
  )
    return <Scanner {...props} />;
  if (["contacts", "networking"].includes(page)) return <Contacts {...props} />;
  if (["badge", "profile"].includes(page)) return <Badge {...props} />;
  if (["engagement", "polls"].includes(page))
    return <EngagementPanel {...props} />;
  if (page === "operations")
    return (
      <>
        <Heading title="Ready for the next guest?" eyebrow="EVENT OPERATIONS" />
        <p className="muted">
          Choose your counter to begin. Scan a badge or find a participant by
          name.
        </p>
        <div className="counter-grid">
          {["registration", "food", "gift", "masterclass", "dinner"].map((n) => {
            const Icon = icons[n];
            return (
              <button className="counter" key={n} onClick={() => go(n)}>
                <Icon size={38} />
                <h2>{names[n]}</h2>
                <span>
                  Open counter <ArrowRight size={18} />
                </span>
              </button>
            );
          })}
        </div>
      </>
    );
  if (page === "event")
    return (
      <>
        <Heading title="Event information">
          <a
            className="primary"
            href="https://annualconclave.asli.org.in/schedule-2026/"
            target="_blank"
            rel="noreferrer"
          >
            Open ASLI website <ExternalLink size={17} />
          </a>
        </Heading>
        <p className="muted">
          Agenda, speakers, venue and event updates are maintained on the
          official ASLI website. If the page below does not load, use “Open ASLI
          website”.
        </p>
        <iframe
          className="event-frame"
          src="https://annualconclave.asli.org.in/schedule-2026/"
          title="Official ASLI Ageing Fest Chennai website"
          referrerPolicy="no-referrer"
        />
      </>
    );
  if (page === "activity") return <Activity {...props} />;
  if (page === "menu")
    return (
      <>
        <Heading title="Your event, at a glance" />
        <div className="menu-list">
          {[
            "event",
            "directory",
            "activity",
            "polls",
            "profile",
            ...(["exhibitor", "sponsor"].includes(me.role) ? ["company"] : []),
          ].map((n) => (
            <button key={n} onClick={() => go(n)}>
              {names[n]}
              <ChevronRight size={18} />
            </button>
          ))}
          <button
            onClick={() =>
              run(async () => {
                await api("/auth/logout", "POST");
                setMe(null);
              })
            }
          >
            Logout / Switch Account
            <LogOut size={18} />
          </button>
        </div>
      </>
    );
  return <HomePanel {...props} />;
}
function useLoad(path: string, run: any) {
  const [data, setData] = useState<any>(null);
  const load = () => run(async () => setData(await api(path)));
  useEffect(() => {
    load();
  }, [path]);
  return [data, load, setData] as const;
}
function Dashboard({ page, run, go }: any) {
  const [data, load] = useLoad("/analytics", run);
  useEffect(() => {
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);
  if (!data) return <p className="muted">Loading event metrics…</p>;
  const stats = [
    [
      "Total registered",
      data.total,
      `${data.delegates} delegates · ${data.companies} exhibitors`,
    ],
    [
      "Checked in",
      data.checked_in,
      `${data.check_in_percentage}% of registered attendees`,
    ],
    [
      "Meals collected",
      data.food,
      `${Math.max(0, data.eligible - data.food)} active entitlements remaining`,
    ],
    [
      "Gifts collected",
      data.gift,
      `${Math.max(0, data.eligible - data.gift)} active entitlements remaining`,
    ],
    [
      "Masterclass",
      data.masterclass_checked_in,
      `${data.masterclass_registered} registered`,
    ],
    [
      "Networking dinner",
      data.dinner_checked_in,
      `${data.dinner_registered} registered`,
    ],
  ];
  return (
    <>
      <Heading
        eyebrow="EVENT OVERVIEW"
        title={
          page === "analytics"
            ? "Every connection counts."
            : "Ageing Fest, in focus."
        }
      >
        <button onClick={load}>
          <RefreshCw size={16} /> Refresh
        </button>
        <button className="primary" onClick={() => go("registration")}>
          <ScanLine size={17} /> Open registration
        </button>
      </Heading>
      <div className="stats">
        {stats.map(([name, value, detail], i) => (
          <div key={name} className={"stat " + (i === 1 ? "featured" : "")}>
            <span>{name}</span>
            <strong>{value}</strong>
            <small>{detail}</small>
          </div>
        ))}
      </div>
      <div className="columns">
        <section className="panel">
          <div className="panel-header">
            <h2>On-ground progress</h2>
            <span className="chip">{data.total} registered</span>
          </div>
          {[
            ["Registration", data.checked_in, data.event_registered],
            ["Food", data.food, data.eligible],
            ["Gifting", data.gift, data.eligible],
            [
              "Masterclass",
              data.masterclass_checked_in,
              data.masterclass_registered,
            ],
            ["Networking dinner", data.dinner_checked_in, data.dinner_registered],
          ].map(([name, value, denom]) => (
            <div className="bar-row" key={name as string}>
              <span>{name}</span>
              <div className="bar">
                <i
                  style={{
                    width: `${denom ? (Number(value) / Number(denom)) * 100 : 0}%`,
                  }}
                />
              </div>
              <b>
                {value} / {denom}
              </b>
            </div>
          ))}
          <div
            className="stats"
            style={{
              marginTop: 30,
              marginBottom: 0,
              gridTemplateColumns: "repeat(3,1fr)",
            }}
          >
            {[
              ["Not checked in", data.not_checked_in],
              ["Gifts collected", data.gift],
              ["QR scans", data.scans],
            ].map(([k, v]) => (
              <div key={k as string}>
                <span className="subtle">{k}</span>
                <h2 style={{ marginTop: 8, marginBottom: 0 }}>{v}</h2>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-header">
            <h2>At your fingertips</h2>
          </div>
          <div className="menu-list">
            {["delegates", "food", "gift"].map((n) => (
              <button key={n} onClick={() => go(n)}>
                {n === "delegates"
                  ? "Manage delegates"
                  : n === "food"
                    ? "Open food counter"
                    : "Open gifting counter"}
                <ArrowUpRight size={17} />
              </button>
            ))}
          </div>
        </section>
      </div>
      <section className="panel">
        <div className="panel-header">
          <h2>Recent activity</h2>
          <small className="muted">Refreshes every 15 seconds</small>
        </div>
        {data.recent.length ? (
          data.recent.map((r: Row) => (
            <div key={r.id} className="activity-row">
              <CheckCircle2 size={20} />
              <div>
                <b>{r.participant}</b>
                <small>
                  {r.purpose === "registration"
                    ? "Checked in"
                    : r.purpose === "food"
                      ? "Meal collected"
                      : "Gift collected"}
                </small>
              </div>
              <time>
                <DateText value={r.created_at} />
              </time>
            </div>
          ))
        ) : (
          <div className="empty">
            Activity will appear when your counters open.
          </div>
        )}
      </section>
    </>
  );
}
function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const old = document.activeElement as HTMLElement;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const nodes = ref.current?.querySelectorAll<HTMLElement>(
          "button,input,select,textarea,a[href]",
        );
        if (!nodes?.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    ref.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      old?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
function SearchField({
  q,
  setQ,
  placeholder = "Search by name, email or organisation",
}: any) {
  return (
    <div className="search">
      <Search size={18} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
    </div>
  );
}
function PersonForm({ p, companies, save, close, self = false, busy }: any) {
  const [draft, setDraft] = useState({ ...p }),
    [err, setErr] = useState(""),
    [saving, setSaving] = useState(false);
  const field = (k: string) => ({
    value: draft[k] || "",
    onChange: (e: any) => setDraft({ ...draft, [k]: e.target.value }),
  });
  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr("");
    try {
      await save(draft);
      close();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      title={
        self
          ? "Edit your profile"
          : p.id
            ? "Edit participant"
            : "Add participant"
      }
      close={close}
    >
      <form onSubmit={submit}>
        {err && (
          <div className="error" role="alert">
            {err}
          </div>
        )}
        <div className="form-grid">
          {[
            ["first_name", "First name"],
            ["last_name", "Last name"],
            ...(!self ? [["email", "Email address"]] : []),
            ["phone", "Phone"],
            ["designation", "Designation"],
            ...(!self
              ? [
                  ["organisation", "Organisation"],
                  ["category", "Category"],
                  ["booth_number", "Booth number"],
                ]
              : []),
            ["linkedin_url", "LinkedIn URL"],
          ].map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                {...field(k)}
                required={["first_name", "email"].includes(k)}
                type={
                  k === "email"
                    ? "email"
                    : k === "linkedin_url"
                      ? "url"
                      : "text"
                }
              />
            </label>
          ))}
          {!self && (
            <>
              <label>
                Participant type
                <select {...field("participant_type")}>
                  <option value="delegate">Delegate</option>
                  <option value="exhibitor">Exhibitor</option>
                  <option value="sponsor">Sponsor</option>
                  <option value="organising_committee">
                    Organising Committee
                  </option>
                  <option value="speaker">Speaker</option>
                </select>
              </label>
              <label>
                Company
                <select
                  value={draft.company_id || ""}
                  onChange={(e) =>
                    setDraft({ ...draft, company_id: e.target.value || null })
                  }
                  required={["exhibitor", "sponsor"].includes(
                    draft.participant_type,
                  )}
                >
                  <option value="">No company</option>
                  {companies?.map((c: Row) => (
                    <option key={c.id} value={c.id}>
                      {c.company_name}
                    </option>
                  ))}
                </select>
              </label>
              {draft.participant_type === "sponsor" && (
                <label>
                  Sponsor tier
                  <input
                    {...field("sponsor_tier")}
                    placeholder="e.g. Title, Platinum, Knowledge, Technology"
                  />
                </label>
              )}
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={draft.active}
                  onChange={(e) =>
                    setDraft({ ...draft, active: e.target.checked })
                  }
                />
                Active participant
              </label>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={draft.asli_member}
                  onChange={(e) =>
                    setDraft({ ...draft, asli_member: e.target.checked })
                  }
                />
                ASLI Member
              </label>
              <span className="full section-label">Registered for</span>
              {[
                ["registered_event", "Main event"],
                ["registered_masterclass", "Masterclass"],
                ["registered_dinner", "Networking dinner"],
              ].map(([k, label]) => (
                <label className="check-label" key={k}>
                  <input
                    type="checkbox"
                    checked={draft[k]}
                    onChange={(e) =>
                      setDraft({ ...draft, [k]: e.target.checked })
                    }
                  />
                  {label}
                </label>
              ))}
            </>
          )}
          <label className="check-label full">
            <input
              type="checkbox"
              checked={draft.directory_opt_in}
              onChange={(e) =>
                setDraft({ ...draft, directory_opt_in: e.target.checked })
              }
            />
            Show my profile in Delegate Directory
          </label>
          <label className="full">
            Profile photo
            <input
              className="upload-input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setSaving(true);
                try {
                  const form = new FormData();
                  form.append("file", f);
                  const r = await api("/uploads", "POST", form);
                  setDraft({ ...draft, profile_image: r.url });
                } catch (e) {
                  setErr((e as Error).message);
                } finally {
                  setSaving(false);
                }
              }}
            />
            {draft.profile_image && (
              <img
                className="avatar"
                src={draft.profile_image}
                alt="Uploaded profile preview"
              />
            )}
          </label>
        </div>
        <div className="actions">
          <button className="primary" disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </button>
          <button type="button" onClick={close}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
function PersonDetail({
  p,
  close,
  run,
  onChange,
  me,
  source = "manual/add-contact",
}: any) {
  const [current, setCurrent] = useState(p),
    [qr, setQr] = useState("");
  useEffect(() => {
    api("/participants/" + p.id)
      .then(setCurrent)
      .catch(() => {});
    if (p.qr_id)
      QRCode.toDataURL(p.qr_id, {
        width: 320,
        margin: 3,
        errorCorrectionLevel: "M",
      }).then(setQr);
  }, [p.id]);
  return (
    <Modal title="Participant profile" close={close}>
      <div className="profile-title">
        <Avatar p={current} large />
        <div>
          <h2>
            {current.first_name} {current.last_name}
          </h2>
          <p>{current.designation}</p>
          <p>{current.organisation}</p>
        </div>
      </div>
      <span className="chip">
        {ROLE_LABELS[current.participant_type] || current.participant_type}
      </span>
      {current.sponsor_tier && (
        <span className="chip gold">{current.sponsor_tier} Sponsor</span>
      )}
      {typeof current.asli_member === "boolean" && (
        <span className={"chip " + (current.asli_member ? "" : "gray")}>
          {current.asli_member ? "ASLI Member" : "Non ASLI Member"}
        </span>
      )}
      {["admin", "operations"].includes(me.role) && (
        <div style={{ margin: "10px 0" }}>
          {[
            ["registered_event", "Event"],
            ["registered_masterclass", "Masterclass"],
            ["registered_dinner", "Dinner"],
          ].map(([k, label]) => (
            <span
              key={k}
              className={"chip " + (current[k] ? "" : "gray")}
              style={{ marginRight: 6 }}
            >
              {label}: {current[k] ? "Registered" : "Not registered"}
            </span>
          ))}
        </div>
      )}
      <div className="profile-info">
        {current.email && (
          <a href={"mailto:" + current.email}>
            <Mail size={18} />
            {current.email}
          </a>
        )}
        {current.phone && (
          <a href={"tel:" + current.phone}>
            <Phone size={18} />
            {current.phone}
          </a>
        )}
        {current.linkedin_url && (
          <a href={current.linkedin_url} target="_blank" rel="noreferrer">
            <ExternalLink size={18} />
            LinkedIn profile
          </a>
        )}
        {!current.email &&
          !current.phone &&
          PARTICIPANT_ROLES.includes(me.role) &&
          current.id !== me.id && (
            <p className="muted">
              Contact details are shared once your connection request is
              approved.
            </p>
          )}
      </div>
      {qr && (
        <img className="qr" src={qr} alt="Permanent participant QR code" />
      )}
      {PARTICIPANT_ROLES.includes(me.role) &&
        current.id !== me.id && (
          <button
            className="primary wide"
            disabled={current.connection_status === "pending" || current.connection_status === "accepted"}
            onClick={() =>
              run(async () => {
                const r = await api("/contacts", "POST", {
                  contact_id: current.id,
                  source,
                });
                setCurrent({ ...current, connection_status: r.status, added: true });
                onChange?.();
              })
            }
          >
            {current.connection_status === "accepted" ? (
              <>
                <Check size={17} />
                Connected
              </>
            ) : current.connection_status === "pending" ? (
              <>
                <Check size={17} />
                Request sent · Awaiting approval
              </>
            ) : (
              <>
                <Plus size={17} />
                Request to Connect
              </>
            )}
          </button>
        )}
    </Modal>
  );
}
function Participants({ page, run, me, admin, setNotice }: any) {
  const [q, setQ] = useState(""),
    [type, setType] = useState(
      page === "delegates" ? "delegate" : page === "members" ? "exhibitor" : "",
    ),
    [company, setCompany] = useState(""),
    [checked, setChecked] = useState(""),
    [food, setFood] = useState(""),
    [gift, setGift] = useState(""),
    [directory, setDirectory] = useState(""),
    [sort, setSort] = useState("first_name"),
    [edit, setEdit] = useState<Row | null>(null),
    [detail, setDetail] = useState<Row | null>(null),
    [deleting, setDeleting] = useState<Row | null>(null),
    [importing, setImporting] = useState(false);
  const [rows, load] = useLoad(
      "/participants?" +
        new URLSearchParams({
          q,
          participant_type: type,
          company_id: company,
          checked,
          food,
          gift,
          directory,
          sort,
        }),
      run,
    ),
    [companies] = useLoad("/companies", run);
  const team = ["admin", "operations"].includes(me.role);
  return (
    <>
      <Heading
        title={names[page]}
        eyebrow={
          page === "directory" ? "MEET THE COMMUNITY" : "PEOPLE & REGISTRATION"
        }
      >
        {team && (
          <>
            {admin && (
              <>
                <a
                  className="primary"
                  style={{
                    background: "white",
                    color: "var(--ink)",
                    border: "1px solid var(--line)",
                  }}
                  href="/api/export/participants"
                >
                  <Download size={16} /> Export
                </a>
                <button onClick={() => setImporting(true)}>
                  <Upload size={16} /> Import CSV
                </button>
              </>
            )}
            <button className="primary" onClick={() => setEdit({ ...blank })}>
              <Plus size={17} />
              Add participant
            </button>
          </>
        )}
      </Heading>
      {page === "directory" && (
        <p className="muted">
          Discover delegates who have chosen to share their profile.
        </p>
      )}
      <div className="toolbar">
        <SearchField {...{ q, setQ }} />
        {team && (
          <>
            <select
              aria-label="Participant type"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="">All types</option>
              <option value="delegate">Delegates</option>
              <option value="exhibitor">Exhibitors</option>
              <option value="sponsor">Sponsors</option>
              <option value="organising_committee">Organising Committee</option>
              <option value="speaker">Speakers</option>
            </select>
            <select
              aria-label="Company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            >
              <option value="">All companies</option>
              {companies?.map((c: Row) => (
                <option key={c.id} value={c.id}>
                  {c.company_name}
                </option>
              ))}
            </select>
            {[
              ["Check-in", checked, setChecked],
              ["Food", food, setFood],
              ["Gift", gift, setGift],
              ["Directory", directory, setDirectory],
            ].map(([label, value, fn]) => (
              <select
                key={label as string}
                aria-label={label as string}
                value={value as string}
                onChange={(e) => (fn as any)(e.target.value)}
              >
                <option value="">{label as string}: all</option>
                <option value="yes">{label as string}: yes</option>
                <option value="no">{label as string}: no</option>
              </select>
            ))}
          </>
        )}
        <select
          aria-label="Sort participants"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="first_name">Name A–Z</option>
          <option value="organisation">Organisation A–Z</option>
          <option value="created_at">Registration date</option>
        </select>
      </div>
      <p className="subtle">{rows?.length ?? "…"} participants</p>
      {team ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Participant</th>
                <th>Organisation</th>
                <th>Type</th>
                <th>Check-in</th>
                <th>Food / Gift</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows?.map((p: Row) => (
                <tr key={p.id}>
                  <td>
                    <button className="table-link" onClick={() => setDetail(p)}>
                      <div className="person-cell">
                        <Avatar p={p} />
                        <div>
                          {p.first_name} {p.last_name}
                          {admin && <small>{p.email}</small>}
                        </div>
                      </div>
                    </button>
                  </td>
                  <td>
                    {p.organisation}
                    <small>{p.designation}</small>
                  </td>
                  <td>
                    <span
                      className={
                        "chip " +
                        (["exhibitor", "sponsor"].includes(p.participant_type)
                          ? "gold"
                          : "")
                      }
                    >
                      {ROLE_LABELS[p.participant_type] || p.participant_type}
                    </span>
                    {p.asli_member && <span className="chip">ASLI</span>}
                    {!p.active && <span className="chip gray">Inactive</span>}
                  </td>
                  <td>
                    <span
                      className={
                        "chip " +
                        (p.collections.some(
                          (c: Row) => c.purpose === "registration",
                        )
                          ? ""
                          : "gray")
                      }
                    >
                      {p.collections.some(
                        (c: Row) => c.purpose === "registration",
                      )
                        ? "Checked in"
                        : "Not checked in"}
                    </span>
                  </td>
                  <td>
                    {p.collections.some((c: Row) => c.purpose === "food")
                      ? "✓"
                      : "—"}{" "}
                    /{" "}
                    {p.collections.some((c: Row) => c.purpose === "gift")
                      ? "✓"
                      : "—"}
                  </td>
                  <td>
                    <button
                      className="icon-btn"
                      aria-label={"Edit " + p.first_name}
                      onClick={() => setEdit(p)}
                    >
                      <Edit3 size={15} />
                    </button>
                    {admin && (
                      <button
                        className="icon-btn danger"
                        aria-label={"Delete " + p.first_name}
                        onClick={() => setDeleting(p)}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows?.length === 0 && (
            <div className="empty">No participants match these filters.</div>
          )}
        </div>
      ) : (
        <div className="card-grid">
          {rows?.map((p: Row) => (
            <button
              key={p.id}
              className="contact-card"
              onClick={() => setDetail(p)}
            >
              <Avatar p={p} />
              <h3>
                {p.first_name} {p.last_name}
              </h3>
              <p>
                {p.designation} · {p.organisation}
              </p>
              <span className="chip">{p.category || "Delegate"}</span>
              {p.connection_status === "accepted" && (
                <span className="chip">Connected</span>
              )}
              {p.connection_status === "pending" && (
                <span className="chip gray">Request sent</span>
              )}
            </button>
          ))}
        </div>
      )}
      {edit && (
        <PersonForm
          p={edit}
          companies={companies}
          close={() => setEdit(null)}
          save={async (p: Row) => {
            await api(
              "/participants" + (p.id ? "/" + p.id : ""),
              p.id ? "PUT" : "POST",
              p,
            );
            load();
            setNotice("Participant saved. The permanent QR is unchanged.");
          }}
        />
      )}
      {detail && (
        <PersonDetail
          p={detail}
          close={() => setDetail(null)}
          {...{ run, me }}
          onChange={load}
        />
      )}
      {deleting && (
        <Modal title="Delete participant?" close={() => setDeleting(null)}>
          <p>
            This permanently removes {deleting.first_name} {deleting.last_name}{" "}
            and their related activity and connections.
          </p>
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                await api("/participants/" + deleting.id, "DELETE");
                setDeleting(null);
                load();
              })
            }
          >
            Delete participant
          </button>
        </Modal>
      )}
      {importing && (
        <ImportDialog run={run} close={() => setImporting(false)} done={load} />
      )}
    </>
  );
}
function ImportDialog({ close, done }: any) {
  const [csv, setCsv] = useState(""),
    [update, setUpdate] = useState(false),
    [result, setResult] = useState<Row | null>(null),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(confirm: boolean) {
    setBusy(true);
    setErr("");
    try {
      setResult(
        await api("/import", "POST", { csv, update_existing: update, confirm }),
      );
      if (confirm) done();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function download() {
    const blob = new Blob(
      [
        JSON.stringify(
          result?.rows.filter((r: Row) => r.status === "error"),
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "import-errors.json";
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <Modal title="Import participants" close={close}>
      <p className="muted">
        Upload a CSV, review validation, then confirm. Existing badges keep
        their QR IDs.
      </p>
      <a href="/api/import/template" className="text-btn">
        Download sample CSV <Download size={15} />
      </a>
      <label>
        CSV file
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) {
              if (f.size > 5_000_000) {
                setErr("Maximum file size is 5 MB");
                return;
              }
              setCsv(await f.text());
              setResult(null);
            }
          }}
        />
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={update}
          onChange={(e) => {
            setUpdate(e.target.checked);
            setResult(null);
          }}
        />
        Update existing records by email
      </label>
      {err && (
        <div className="error" role="alert">
          {err}
        </div>
      )}
      {result && (
        <>
          <p>
            {result.confirmed ? "Import completed" : "Preview only"} · Imported:{" "}
            {result.summary.imported} · Updated: {result.summary.updated} ·
            Skipped: {result.summary.skipped} · Errors: {result.summary.errors}
          </p>
          <div className="table-wrap" style={{ maxHeight: 260 }}>
            <table>
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Error</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r: Row) => (
                  <tr key={r.row} className={r.error ? "danger" : ""}>
                    <td>{r.row}</td>
                    <td>{r.email}</td>
                    <td>{r.status}</td>
                    <td style={{ whiteSpace: "normal" }}>{r.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {result.summary.errors > 0 && (
            <button onClick={download}>Download error rows</button>
          )}
        </>
      )}
      <div className="actions" style={{ marginTop: 20 }}>
        {!result?.confirmed && (
          <button disabled={!csv || busy} onClick={() => submit(false)}>
            Validate & preview
          </button>
        )}
        {result && !result.confirmed && (
          <button
            className="primary"
            disabled={busy}
            onClick={() => submit(true)}
          >
            Confirm valid records
          </button>
        )}
        {result?.confirmed && (
          <button className="primary" onClick={close}>
            Done
          </button>
        )}
      </div>
    </Modal>
  );
}
function CompanyForm({ company, save, close }: any) {
  const [draft, setDraft] = useState({ ...company }),
    [tag, setTag] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Modal title={company.id ? "Edit company" : "Add company"} close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await save(draft);
            close();
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {err && <div className="error">{err}</div>}
        <div className="form-grid">
          <label className="check-label">
            <input
              type="checkbox"
              checked={draft.is_exhibitor}
              onChange={(e) =>
                setDraft({ ...draft, is_exhibitor: e.target.checked })
              }
            />
            Exhibitor
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              checked={draft.is_sponsor}
              onChange={(e) =>
                setDraft({ ...draft, is_sponsor: e.target.checked })
              }
            />
            Sponsor
          </label>
        </div>
        {[
          ["company_name", "Company name"],
          ["description", "Description"],
          ["website", "Website"],
          ["linkedin_url", "LinkedIn URL"],
          ["booth_number", "Booth number"],
        ].map(([k, label]) => (
          <label key={k}>
            {label}
            {k === "description" ? (
              <textarea
                value={draft[k]}
                onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
              />
            ) : (
              <input
                value={draft[k]}
                onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                required={k === "company_name"}
                type={["website", "linkedin_url"].includes(k) ? "url" : "text"}
              />
            )}
          </label>
        ))}
        <label>Service tags</label>
        <div className="tags-input">
          <input
            aria-label="New service tag"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            placeholder="Type a service"
          />
          <button
            type="button"
            onClick={() => {
              if (tag.trim())
                setDraft({
                  ...draft,
                  services: [...new Set([...draft.services, tag.trim()])],
                });
              setTag("");
            }}
          >
            Add tag
          </button>
        </div>
        <div style={{ margin: "12px 0" }}>
          {draft.services.map((s: string) => (
            <button
              type="button"
              key={s}
              className="chip"
              onClick={() =>
                setDraft({
                  ...draft,
                  services: draft.services.filter((x: string) => x !== s),
                })
              }
            >
              {s}
              <X size={12} />
            </button>
          ))}
        </div>
        <label>
          Company logo
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              try {
                const form = new FormData();
                form.append("file", f);
                setDraft({
                  ...draft,
                  logo: (await api("/uploads", "POST", form)).url,
                });
              } catch (e) {
                setErr((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        {draft.logo && (
          <img
            src={draft.logo}
            className="company-logo"
            alt="Company logo preview"
          />
        )}
        <button className="primary" disabled={busy}>
          Save company
        </button>
      </form>
    </Modal>
  );
}
function Companies({ page, me, run, admin }: any) {
  const sponsorMode = page === "sponsors";
  const filterKey = sponsorMode ? "is_sponsor" : "is_exhibitor";
  const [memberEdit, setMemberEdit] = useState<Row | null>(null),
    [memberDelete, setMemberDelete] = useState<Row | null>(null);
  const [allCompanies, load] = useLoad("/companies", run),
    [q, setQ] = useState(""),
    [tag, setTag] = useState(""),
    [detail, setDetail] = useState<Row | null>(null),
    [person, setPerson] = useState<Row | null>(null),
    [edit, setEdit] = useState<Row | null>(null),
    [deleting, setDeleting] = useState<Row | null>(null);
  const companies =
    page === "company"
      ? allCompanies
      : allCompanies?.filter((c: Row) => c[filterKey]);
  useEffect(() => {
    if (page === "company" && me.company_id)
      api("/companies/" + me.company_id).then(setDetail);
  }, []);
  const open = (c: Row) =>
    run(async () => setDetail(await api("/companies/" + c.id)));
  return (
    <>
      <Heading
        title={
          page === "companies"
            ? sponsorMode
              ? "Sponsor companies"
              : "Exhibitor companies"
            : page === "company"
              ? "Your company"
              : sponsorMode
                ? "Meet our sponsors"
                : "Discover the exhibitors"
        }
        eyebrow={
          sponsorMode ? "PARTNERS MAKING IT POSSIBLE" : "IDEAS. EXPERTISE. OPPORTUNITY."
        }
      >
        {admin && (
          <button
            className="primary"
            onClick={() =>
              setEdit({ ...blankCompany, is_sponsor: sponsorMode })
            }
          >
            <Plus size={17} />
            Add company
          </button>
        )}
      </Heading>
      <div className="toolbar">
        <SearchField {...{ q, setQ }} placeholder="Search companies" />
        <select
          aria-label="Service tag"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
        >
          <option value="">All services</option>
          {[
            ...new Set<string>(
              companies?.flatMap((c: Row) => c.services) || [],
            ),
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="card-grid">
        {companies
          ?.filter(
            (c: Row) =>
              c.company_name.toLowerCase().includes(q.toLowerCase()) &&
              (!tag || c.services.includes(tag)),
          )
          .map((c: Row) => (
            <button key={c.id} className="company-card" onClick={() => open(c)}>
              <span className="booth">BOOTH {c.booth_number || "TBC"}</span>
              {c.logo ? (
                <img className="company-logo" src={c.logo} alt="" />
              ) : (
                <span className="company-logo">{c.company_name[0]}</span>
              )}
              <h2>{c.company_name}</h2>
              <p>{c.description.slice(0, 140)}</p>
              <div>
                {c.services.map((t: string) => (
                  <span key={t} className="chip">
                    {t}
                  </span>
                ))}
              </div>
              <span className="text-btn" style={{ marginTop: 15 }}>
                Explore company <ArrowUpRight size={16} />
              </span>
            </button>
          ))}
      </div>
      {companies?.length === 0 && (
        <div className="empty">
          {sponsorMode
            ? "Sponsor companies will appear here."
            : "Exhibitor companies will appear here."}
        </div>
      )}
      {detail && !person && !edit && !memberEdit && !memberDelete && (
        <Modal title={detail.company_name} close={() => setDetail(null)}>
          <p>{detail.description}</p>
          <span className="chip gold">
            Booth {detail.booth_number || "TBC"}
          </span>
          {detail.services.map((t: string) => (
            <span className="chip" key={t}>
              {t}
            </span>
          ))}
          <div className="profile-info">
            {detail.website && (
              <a href={detail.website} target="_blank" rel="noreferrer">
                Website <ExternalLink size={16} />
              </a>
            )}
            {detail.linkedin_url && (
              <a href={detail.linkedin_url} target="_blank" rel="noreferrer">
                LinkedIn <ExternalLink size={16} />
              </a>
            )}
          </div>
          {(admin || me.company_id === detail.id) && (
            <div className="actions">
              <button onClick={() => setEdit(detail)}>
                <Edit3 size={15} />
                Edit company
              </button>
              {admin && (
                <button
                  className="danger"
                  onClick={() => {
                    setDeleting(detail);
                    setDetail(null);
                  }}
                >
                  <Trash2 size={15} />
                  Delete
                </button>
              )}
            </div>
          )}
          <div className="panel-header" style={{ marginTop: 25 }}>
            <h3>People / Members</h3>
            {admin && (
              <button
                onClick={() =>
                  setMemberEdit({
                    ...blank,
                    participant_type: "exhibitor",
                    company_id: detail.id,
                    organisation: detail.company_name,
                    booth_number: detail.booth_number,
                  })
                }
              >
                <Plus size={16} />
                Add member
              </button>
            )}
          </div>
          {detail.members?.map((p: Row) => (
            <div className="activity-row" key={p.id}>
              <Avatar p={p} />
              <button className="table-link" onClick={() => setPerson(p)}>
                <div>
                  <b>
                    {p.first_name} {p.last_name}
                  </b>
                  <small>{p.designation}</small>
                  {admin && <small>{p.email}</small>}
                  {admin && p.phone && <small>{p.phone}</small>}
                </div>
              </button>
              {p.connection_status === "accepted" && (
                <span className="chip">Connected</span>
              )}
              {p.connection_status === "pending" && (
                <span className="chip gray">Request sent</span>
              )}
              {admin && (
                <>
                  <button
                    aria-label={"Edit member " + p.first_name}
                    className="icon-btn"
                    onClick={() => setMemberEdit(p)}
                  >
                    <Edit3 size={16} />
                  </button>
                  <button
                    aria-label={"Delete member " + p.first_name}
                    className="icon-btn danger"
                    onClick={() => setMemberDelete(p)}
                  >
                    <Trash2 size={16} />
                  </button>
                </>
              )}
            </div>
          ))}
          {admin && (
            <p className="hint">Add and manage this exhibitor’s people here.</p>
          )}
        </Modal>
      )}
      {memberEdit && (
        <PersonForm
          p={memberEdit}
          companies={companies}
          close={() => setMemberEdit(null)}
          save={async (p: Row) => {
            await api(
              "/participants" + (p.id ? "/" + p.id : ""),
              p.id ? "PUT" : "POST",
              p,
            );
            if (detail) await open(detail);
          }}
        />
      )}
      {memberDelete && (
        <Modal title="Delete member?" close={() => setMemberDelete(null)}>
          <p>
            Permanently delete {memberDelete.first_name}{" "}
            {memberDelete.last_name} and their activity?
          </p>
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                await api("/participants/" + memberDelete.id, "DELETE");
                setMemberDelete(null);
                if (detail) await open(detail);
              })
            }
          >
            Delete member
          </button>
        </Modal>
      )}
      {person && (
        <PersonDetail
          p={person}
          close={() => setPerson(null)}
          {...{ run, me }}
          source="exhibitor_directory"
          onChange={() => {
            if (detail) open(detail);
          }}
        />
      )}
      {edit && (
        <CompanyForm
          company={edit}
          close={() => setEdit(null)}
          save={async (c: Row) => {
            await api(
              "/companies" + (c.id ? "/" + c.id : ""),
              c.id ? "PUT" : "POST",
              c,
            );
            load();
            if (detail) open(detail);
          }}
        />
      )}
      {deleting && (
        <Modal title="Delete company?" close={() => setDeleting(null)}>
          <p>
            Reassign or delete its members before deleting{" "}
            {deleting.company_name}.
          </p>
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                await api("/companies/" + deleting.id, "DELETE");
                setDeleting(null);
                load();
              })
            }
          >
            Delete company
          </button>
        </Modal>
      )}
    </>
  );
}
function Contacts({ me, run }: any) {
  const isAttendee = PARTICIPANT_ROLES.includes(me.role);
  const [company, setCompany] = useState(false),
    [q, setQ] = useState(""),
    [person, setPerson] = useState<Row | null>(null),
    [requests, setRequests] = useState<Row[]>([]),
    [rows, load] = useLoad(
      "/contacts?" + new URLSearchParams({ company: String(company), q }),
      run,
    );
  const loadRequests = () => {
    if (!isAttendee) return;
    api("/contacts/requests")
      .then(setRequests)
      .catch(() => {});
  };
  useEffect(loadRequests, []);
  async function respond(id: string, accept: boolean) {
    await run(async () => {
      await api("/contacts/" + id + "/respond", "POST", { accept });
      loadRequests();
      load();
    });
  }
  return (
    <>
      <Heading
        title={
          ["admin", "operations"].includes(me.role)
            ? "Networking connections"
            : "Conversations worth keeping."
        }
        eyebrow="YOUR NETWORK"
      />
      {isAttendee && requests.length > 0 && (
        <section className="panel">
          <h3>Connection requests ({requests.length})</h3>
          <p className="muted">
            Approve a request to share your contact details with them, and
            theirs with you.
          </p>
          {requests.map((r: Row) => (
            <div className="activity-row" key={r.id}>
              <Avatar p={r.participant} />
              <div>
                <b>
                  {r.participant.first_name} {r.participant.last_name}
                </b>
                <small>
                  {r.participant.designation} · {r.participant.organisation}
                </small>
              </div>
              <div className="actions">
                <button className="primary" onClick={() => respond(r.id, true)}>
                  Approve
                </button>
                <button onClick={() => respond(r.id, false)}>Decline</button>
              </div>
            </div>
          ))}
        </section>
      )}
      {["exhibitor", "sponsor"].includes(me.role) && (
        <div className="tab-row">
          <button
            className={!company ? "active" : ""}
            onClick={() => setCompany(false)}
          >
            My Contacts
          </button>
          <button
            className={company ? "active" : ""}
            onClick={() => setCompany(true)}
          >
            Company Contacts
          </button>
        </div>
      )}
      <section className="panel">
        <h3>Add a contact</h3>
        <p className="muted">
          They'll need to approve your request before contact details are
          shared.
        </p>
        <PeoplePicker onSelect={(p: Row) => setPerson(p)} />
      </section>
      <div className="toolbar">
        <SearchField
          {...{ q, setQ }}
          placeholder="Search name, organisation or designation"
        />
      </div>
      <p className="subtle">
        {rows?.length ?? "…"} connections · Profiles stay up to date
      </p>
      <div className="card-grid">
        {rows?.map((r: Row) => (
          <button
            key={r.id}
            className="contact-card"
            onClick={() => setPerson(r.participant)}
          >
            <Avatar p={r.participant} />
            <h3>
              {r.participant.first_name} {r.participant.last_name}
            </h3>
            <p>{r.participant.designation}</p>
            <p>{r.participant.organisation}</p>
            <small>{r.participant.email}</small>
            {(company || ["admin", "operations"].includes(me.role)) && (
              <p style={{ marginTop: 15 }}>Collected by {r.collected_by}</p>
            )}
          </button>
        ))}
      </div>
      {rows?.length === 0 && (
        <div className="empty">
          <Contact size={36} />
          <h3>Your next connection is one scan away.</h3>
          <p>Scan a badge or add a member from the exhibitor directory.</p>
        </div>
      )}
      {person && (
        <PersonDetail
          p={person}
          close={() => setPerson(null)}
          {...{ run, me }}
          onChange={load}
        />
      )}
    </>
  );
}
function Badge({ me, setMe, run, page }: any) {
  const [qr, setQr] = useState(""),
    [edit, setEdit] = useState(page === "profile");
  useEffect(() => {
    QRCode.toDataURL(me.profile.qr_id, {
      width: 420,
      margin: 3,
      errorCorrectionLevel: "M",
    }).then(setQr);
  }, [me.profile.qr_id]);
  return (
    <>
      <Heading title="Your Ageing Fest badge." eyebrow="MY BADGE">
        <button onClick={() => setEdit(true)}>
          <Edit3 size={16} />
          Edit profile
        </button>
      </Heading>
      <div className="badge">
        <div className="badge-top">
          <Brand />
        </div>
        <div className="badge-body">
          <span className="chip gold">
            {(ROLE_LABELS[me.role] || me.role).toUpperCase()}
          </span>{" "}
          <span className="chip">
            {me.profile.asli_member ? "ASLI Member" : "Non ASLI Member"}
          </span>
          <div style={{ marginTop: 20 }}>
            <Avatar p={me.profile} large />
          </div>
          <h2>
            {me.profile.first_name} {me.profile.last_name}
          </h2>
          <p>{me.profile.designation}</p>
          <p>
            <b>{me.profile.organisation}</b>
          </p>
          {qr && (
            <img
              className="qr"
              src={qr}
              alt="Your permanent ASLI participant QR code"
            />
          )}
          <p className="hint">
            Show this code at registration, food and gifting counters.
            <br />
            Share it to make a new connection.
          </p>
          <p>{me.profile.email}</p>
          <p>{me.profile.phone}</p>
          {me.profile.linkedin_url && (
            <a href={me.profile.linkedin_url} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
          )}
        </div>
        <div className="badge-foot">ONE BADGE. EVERY CONNECTION.</div>
      </div>
      {qr && (
        <div style={{ textAlign: "center", marginTop: 20 }}>
          <button
            className="text-btn"
            onClick={() =>
              run(() =>
                downloadBadge(me.profile, ROLE_LABELS[me.role] || me.role, qr),
              )
            }
          >
            Download ID card <Download size={16} />
          </button>
        </div>
      )}
      {edit && (
        <PersonForm
          p={me.profile}
          self
          close={() => setEdit(false)}
          save={async (p: Row) => {
            await api("/participants/" + p.id, "PUT", p);
            setMe(await api("/auth/me"));
          }}
        />
      )}
    </>
  );
}
function Activity({ me, run }: any) {
  const [p] = useLoad("/participants/" + me.id, run);
  return (
    <>
      <Heading title="My event activity" />
      <div className="counter-grid">
        {["registration", "food", "gift"].map((n) => {
          const c = p?.collections.find((c: Row) => c.purpose === n);
          const Icon = icons[n];
          return (
            <div className="panel" key={n}>
              <Icon size={30} />
              <h2 style={{ marginTop: 20 }}>{names[n]}</h2>
              <span className={"chip " + (!c ? "gray" : "")}>
                {c
                  ? n === "registration"
                    ? "✓ Checked in"
                    : "✓ Collected"
                  : n === "registration"
                    ? "Not checked in"
                    : "Not collected"}
              </span>
              {c && (
                <p className="muted" style={{ marginTop: 15 }}>
                  <DateText value={c.created_at} />
                </p>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
function HomePanel(props: any) {
  const { me, go, run } = props;
  const [announcements] = useLoad("/announcements", run);
  return (
    <>
      <div className="welcome">
        <div>
          <div className="eyebrow">WELCOME TO YOUR AGEING FEST</div>
          <h1>Hello, {me.profile.first_name}.</h1>
          <p>A shared purpose. A room full of possibilities.</p>
        </div>
        <button className="primary" onClick={() => go("badge")}>
          <QrCode size={19} /> View my badge
        </button>
      </div>
      <div className="quick-grid">
        <button onClick={() => go("scan")}>
          <ScanLine size={22} />
          Make a connection
          <ArrowUpRight size={18} />
        </button>
        <button onClick={() => go("exhibitors")}>
          <Building2 size={22} />
          Meet exhibitors
          <ArrowUpRight size={18} />
        </button>
        <button onClick={() => go("event")}>
          <Calendar size={22} />
          Explore the event
          <ArrowUpRight size={18} />
        </button>
      </div>
      <div className="columns">
        <section className="panel">
          <div className="panel-header">
            <h2>From the event desk</h2>
            <Bell size={19} />
          </div>
          {announcements?.map((a: Row) => (
            <div key={a.id} className="session-row">
              <span className="section-label">ANNOUNCEMENT</span>
              <h3>{a.title}</h3>
              <p className="muted">{a.message}</p>
            </div>
          ))}
        </section>
        <section className="panel">
          <span className="section-label">OFFICIAL EVENT INFORMATION</span>
          <h2 style={{ marginTop: 16 }}>
            All the details,
            <br />
            straight from ASLI.
          </h2>
          <p className="muted">
            Find the agenda, speakers, venue, sponsors and FAQs on the official
            event website.
          </p>
          <button onClick={() => go("event")}>
            View event information
            <ArrowUpRight size={17} />
          </button>
        </section>
      </div>
      <EngagementPanel {...props} compact />
    </>
  );
}
function Scanner({ page, run, me, go }: any) {
  const networking = page === "scan",
    purpose = networking ? "networking" : page;
  const [p, setP] = useState<Row | null>(null),
    [q, setQ] = useState(""),
    [results, setResults] = useState<Row[]>([]),
    [camera, setCamera] = useState(false),
    [camError, setCamError] = useState(""),
    [token, setToken] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [connectionStatus, setConnectionStatus] = useState<string | null>(null);
  const [contactSource, setContactSource] = useState("manual/add-contact");
  const scanner = useRef<any>(null),
    lock = useRef(false);
  async function stop() {
    const s = scanner.current;
    if (s) {
      scanner.current = null;
      try {
        await s.stop();
        s.clear();
      } catch {}
    }
    setCamera(false);
  }
  async function resolve(value: string) {
    if (lock.current) return;
    lock.current = true;
    setCamError("");
    await stop();
    try {
      const person = await api("/scans", "POST", {
        qr_id: value,
        scan_type: purpose,
      });
      setP(person);
      setContactSource("qr_scan");
      setConnectionStatus(person.connection_status);
      const c = person.collections?.find((x: Row) => x.purpose === purpose);
      setStatus(
        c
          ? `${PURPOSE_META[purpose]?.already} · ${new Date(c.created_at).toLocaleString()}`
          : "",
      );
    } catch (e) {
      setCamError((e as Error).message);
      lock.current = false;
    }
  }
  useEffect(
    () => () => {
      const s = scanner.current;
      if (s)
        s.stop()
          .then(() => s.clear())
          .catch(() => {});
    },
    [],
  );
  async function start() {
    setP(null);
    setStatus("");
    setCamError("");
    lock.current = false;
    setCamera(true);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const s = new Html5Qrcode("qr-reader");
      scanner.current = s;
      await s.start(
        { facingMode: "environment" },
        { fps: 8, qrbox: { width: 240, height: 240 } },
        (value) => {
          void resolve(value);
        },
        () => {},
      );
    } catch (e) {
      setCamera(false);
      setCamError(
        "Camera could not start. Allow camera access, use HTTPS, and check that a camera is available. You can use the fallback below.",
      );
      scanner.current = null;
    }
  }
  async function collect() {
    setBusy(true);
    try {
      const r = await api("/collections", "POST", {
        participant_id: p!.id,
        purpose,
      });
      setStatus(
        `${r.already_processed ? PURPOSE_META[purpose]?.already : PURPOSE_META[purpose]?.done} · ${new Date(r.created_at).toLocaleString()}`,
      );
    } catch (e) {
      setCamError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title={
          networking
            ? "A new connection starts here."
            : names[page] + " counter"
        }
        eyebrow={networking ? "SCAN & CONNECT" : "EVENT OPERATIONS"}
      >
        {!networking && (
          <button
            onClick={() => go(me.role === "admin" ? "dashboard" : "operations")}
          >
            <ArrowLeft size={16} />
            Counters
          </button>
        )}
      </Heading>
      <div style={{ maxWidth: 650, margin: "auto" }}>
        {!p && (
          <div className="panel">
            <div className="scanner-view">
              <div id="qr-reader" style={{ width: "100%" }} />
              {!camera && (
                <>
                  <ScanLine size={58} strokeWidth={1} />
                  <p className="muted" style={{ marginTop: 15 }}>
                    Position an ASLI badge inside the frame
                  </p>
                </>
              )}
            </div>
            {camera ? (
              <button className="wide" onClick={stop}>
                <X size={17} />
                Close camera
              </button>
            ) : (
              <button className="primary wide" onClick={start}>
                <ScanLine size={18} />
                Start camera
              </button>
            )}
          </div>
        )}
        {camError && (
          <div role="alert" className="error">
            {camError}
          </div>
        )}
        {p && (
          <div className="scanner-result">
            <div className="profile-title">
              <Avatar p={p} large />
              <div>
                <h2>
                  {p.first_name} {p.last_name}
                </h2>
                <p>{p.organisation}</p>
                <p>
                  {p.designation} · {p.participant_type}
                </p>
              </div>
            </div>
            {networking ? (
              <>
                {p.email && <p>{p.email}</p>}
                {p.phone && <p>{p.phone}</p>}
                {p.linkedin_url && (
                  <p>
                    <a href={p.linkedin_url} target="_blank" rel="noreferrer">
                      LinkedIn profile
                    </a>
                  </p>
                )}
                {!p.email && !p.phone && p.id !== me.id && (
                  <p className="muted">
                    Contact details are shared once your connection request is
                    approved.
                  </p>
                )}
                <button
                  className="primary wide"
                  disabled={
                    p.id === me.id ||
                    connectionStatus === "pending" ||
                    connectionStatus === "accepted"
                  }
                  onClick={() =>
                    run(async () => {
                      const r = await api("/contacts", "POST", {
                        contact_id: p.id,
                        source: contactSource,
                      });
                      setConnectionStatus(r.status);
                    })
                  }
                >
                  {p.id === me.id
                    ? "This is your badge"
                    : connectionStatus === "accepted"
                      ? "Connected"
                      : connectionStatus === "pending"
                        ? "Request sent · Awaiting approval"
                        : "Request to Connect"}
                </button>
              </>
            ) : (
              <>
                {status ? (
                  <div className="notice" role="status">
                    <CheckCircle2 size={20} />
                    {status}
                  </div>
                ) : PURPOSE_META[purpose]?.field && !p[PURPOSE_META[purpose].field] ? (
                  <div role="alert" className="error">
                    {p.first_name} {p.last_name} is not registered for{" "}
                    {PURPOSE_META[purpose].label}.
                  </div>
                ) : (
                  <>
                    <p>{PURPOSE_META[purpose]?.ready}</p>
                    <button
                      className="primary wide"
                      disabled={busy}
                      onClick={collect}
                    >
                      {PURPOSE_META[purpose]?.action}
                    </button>
                  </>
                )}
              </>
            )}
            <button
              className="wide"
              style={{ marginTop: 12 }}
              onClick={() => {
                setP(null);
                setStatus("");
                setToken("");
                setConnectionStatus(null);
                lock.current = false;
                setCamError("");
              }}
            >
              Scan Next <ArrowRight size={16} />
            </button>
          </div>
        )}
        {!p && (
          <section className="panel">
            <h3>Find a participant</h3>
            <p className="muted">
              Search by name or email, then select a person.
            </p>
            <PeoplePicker
              onSelect={async (person: Row) => {
                await stop();
                setContactSource("manual/add-contact");
                setP(person);
                setConnectionStatus(person.connection_status);
                const c = person.collections?.find(
                  (x: Row) => x.purpose === purpose,
                );
                setStatus(
                  c
                    ? `${PURPOSE_META[purpose]?.already} · ${new Date(c.created_at).toLocaleString()}`
                    : "",
                );
              }}
            />
          </section>
        )}
      </div>
    </>
  );
}
function EngagementPanel({ run, admin = false, compact = false }: any) {
  const [sessions, loadSessions] = useLoad("/sessions", run),
    [polls, loadPolls] = useLoad("/polls", run),
    [announcements, loadAnnouncements] = useLoad("/announcements", run),
    [form, setForm] = useState(""),
    [err, setErr] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const obj = Object.fromEntries(f);
    try {
      if (form === "session") {
        await api("/sessions", "POST", {
          ...obj,
          starts_at: new Date(obj.starts_at as string).toISOString(),
        });
        loadSessions();
      }
      if (form === "poll") {
        await api("/polls", "POST", {
          ...obj,
          options: (obj.options as string).split("\n").filter(Boolean),
          session_id: obj.session_id || null,
          active: f.has("active"),
        });
        loadPolls();
      }
      if (form === "announcement") {
        await api("/announcements", "POST", {
          ...obj,
          published: f.has("published"),
        });
        loadAnnouncements();
      }
      setForm("");
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  return (
    <>
      {!compact && (
        <Heading
          title={admin ? "Engagement" : "Have your say"}
          eyebrow="PARTICIPATE & CONNECT"
        >
          {admin && (
            <>
              <button onClick={() => setForm("session")}>
                <Plus size={16} />
                Session
              </button>
              <button onClick={() => setForm("poll")}>
                <Plus size={16} />
                Poll
              </button>
              <button onClick={() => setForm("announcement")}>
                <Plus size={16} />
                Announcement
              </button>
            </>
          )}
        </Heading>
      )}
      <section className="panel">
        <div className="panel-header">
          <h2>Be part of the conversation</h2>
          <span className="chip">Session interest</span>
        </div>
        <p className="muted">
          Let us know which sessions interest you. See the official website for
          the full agenda.
        </p>
        {sessions?.map((s: Row) => (
          <div className="session-row" key={s.id}>
            <small>
              <DateText value={s.starts_at} />
            </small>
            <h3>{s.title}</h3>
            {s.external_url && (
              <a
                className="subtle"
                href={s.external_url}
                target="_blank"
                rel="noreferrer"
              >
                View event details ↗
              </a>
            )}
            {admin ? (
              <>
                <p className="muted">
                  Going: {s.going} · Not going: {s.not_going}
                </p>
                <DeleteContent
                  kind="session"
                  id={s.id}
                  run={run}
                  done={loadSessions}
                />
              </>
            ) : (
              <div className="toggle">
                {[true, false].map((going) => (
                  <button
                    key={String(going)}
                    className={s.my_response === going ? "active" : ""}
                    onClick={() =>
                      run(async () => {
                        await api("/sessions/" + s.id + "/response", "POST", {
                          going,
                        });
                        loadSessions();
                      })
                    }
                  >
                    {going ? "Going" : "Not Going"}
                    {s.my_response === going && <Check size={15} />}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {sessions?.length === 0 && (
          <p className="empty">Session engagement will open here.</p>
        )}
      </section>
      {!compact && (
        <section className="panel">
          <h2>Event polls</h2>
          {polls?.map((p: Row) => (
            <div className="session-row" key={p.id}>
              <span className="section-label">{p.title}</span>
              <h3>{p.question}</h3>
              {p.options.map((o: Row) => (
                <button
                  className={
                    "poll-option " + (p.my_vote === o.id ? "primary" : "")
                  }
                  key={o.id}
                  disabled={admin || !!p.my_vote || !p.active}
                  onClick={() =>
                    run(async () => {
                      await api("/polls/" + p.id + "/vote", "POST", {
                        option_id: o.id,
                      });
                      loadPolls();
                    })
                  }
                >
                  <span>{o.label}</span>
                  {(admin || p.my_vote) && (
                    <span>
                      {o.count} ·{" "}
                      {p.total ? Math.round((o.count / p.total) * 100) : 0}%
                    </span>
                  )}
                </button>
              ))}
              <p className="subtle">
                {p.total} responses{" "}
                {p.my_vote ? "· Your response is recorded." : ""}
              </p>
              {admin && (
                <div className="actions">
                  <button
                    onClick={() =>
                      run(async () => {
                        await api("/polls/" + p.id, "PATCH", {
                          active: !p.active,
                        });
                        loadPolls();
                      })
                    }
                  >
                    {p.active ? "Close poll" : "Reopen poll"}
                  </button>
                  <DeleteContent
                    kind="poll"
                    id={p.id}
                    run={run}
                    done={loadPolls}
                  />
                </div>
              )}
            </div>
          ))}
        </section>
      )}
      {admin && (
        <section className="panel">
          <h2>Announcements</h2>
          {announcements?.map((a: Row) => (
            <div className="session-row" key={a.id}>
              <h3>{a.title}</h3>
              <p>{a.message}</p>
              <div className="actions">
                <button
                  onClick={() =>
                    run(async () => {
                      await api("/announcements/" + a.id, "PUT", {
                        ...a,
                        published: !a.published,
                      });
                      loadAnnouncements();
                    })
                  }
                >
                  {a.published ? "Unpublish" : "Publish"}
                </button>
                <DeleteContent
                  kind="announcement"
                  id={a.id}
                  run={run}
                  done={loadAnnouncements}
                />
              </div>
            </div>
          ))}
        </section>
      )}
      {form && (
        <Modal title={"Create " + form} close={() => setForm("")}>
          <form onSubmit={submit}>
            {err && <div className="error">{err}</div>}
            <label>
              Title
              <input name="title" required />
            </label>
            {form === "session" && (
              <>
                <label>
                  Date and time
                  <input name="starts_at" type="datetime-local" required />
                </label>
                <label>
                  Official event URL
                  <input
                    name="external_url"
                    type="url"
                    defaultValue="https://annualconclave.asli.org.in/schedule-2026/"
                  />
                </label>
              </>
            )}
            {form === "poll" && (
              <>
                <label>
                  Question
                  <input name="question" required />
                </label>
                <label>
                  Options, one per line
                  <textarea name="options" required />
                </label>
                <label>
                  Session (optional)
                  <select name="session_id">
                    <option value="">No session</option>
                    {sessions?.map((s: Row) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="check-label">
                  <input name="active" type="checkbox" defaultChecked />
                  Active
                </label>
              </>
            )}
            {form === "announcement" && (
              <>
                <label>
                  Message
                  <textarea name="message" required />
                </label>
                <label className="check-label">
                  <input name="published" type="checkbox" defaultChecked />
                  Published
                </label>
              </>
            )}
            <button className="primary">Create {form}</button>
          </form>
        </Modal>
      )}
    </>
  );
}
function DeleteContent({ kind, id, run, done }: any) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <button className="danger" onClick={() => setConfirm(true)}>
        Delete
      </button>
      {confirm && (
        <Modal title={"Delete " + kind + "?"} close={() => setConfirm(false)}>
          <p>
            This also removes related responses. This action cannot be undone.
          </p>
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                await api("/content/" + kind + "/" + id, "DELETE");
                setConfirm(false);
                done();
              })
            }
          >
            Delete {kind}
          </button>
        </Modal>
      )}
    </>
  );
}

function PeoplePicker({
  onSelect,
}: {
  onSelect: (person: Row) => void | Promise<void>;
}) {
  const [query, setQuery] = useState(""),
    [results, setResults] = useState<Row[]>([]),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [open, setOpen] = useState(false),
    [index, setIndex] = useState(-1);
  const id = useRef("people-" + Math.random().toString(36).slice(2));
  useEffect(() => {
    let cancelled = false;
    setResults([]);
    setIndex(-1);
    setError("");
    if (query.trim().length < 2) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const rows = await api("/people/search?q=" + encodeURIComponent(query));
        if (!cancelled) setResults(rows);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);
  async function choose(p: Row) {
    try {
      await onSelect(p);
      setQuery("");
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="people-picker">
      <label>
        Search name or email
        <input
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && query.trim().length >= 2}
          aria-controls={id.current}
          aria-activedescendant={
            index >= 0 ? id.current + "-" + index : undefined
          }
          placeholder="Type at least 2 characters"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setIndex((i) => Math.min(i + 1, results.length - 1));
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setIndex((i) => Math.max(0, i - 1));
            }
            if (e.key === "Enter") {
              e.preventDefault();
              if (results[index >= 0 ? index : 0])
                void choose(results[index >= 0 ? index : 0]);
            }
          }}
        />
      </label>
      {open && query.trim().length >= 2 && (
        <div
          className="people-results"
          id={id.current}
          role="listbox"
          aria-label="Matching participants"
        >
          {loading ? (
            <p role="status">Searching…</p>
          ) : error ? (
            <p role="alert" className="danger">
              {error}
            </p>
          ) : !results.length ? (
            <p role="status">No matching active participants.</p>
          ) : (
            results.map((p, i) => (
              <button
                key={p.id}
                id={id.current + "-" + i}
                role="option"
                aria-selected={i === index}
                onClick={() => choose(p)}
              >
                <Avatar p={p} />
                <span>
                  <b>
                    {p.first_name} {p.last_name}
                  </b>
                  {p.email && <small>{p.email}</small>}
                  <small>
                    {p.organisation} · {p.participant_type}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
