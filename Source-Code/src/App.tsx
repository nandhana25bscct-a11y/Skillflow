import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDownUp, ArrowRight, BadgeCheck, Bookmark, Check, ChevronDown,
  CircleHelp, Clock3, Code2, Compass, CookingPot, Crosshair, GraduationCap, Heart, Laptop, ListFilter,
  LoaderCircle, LockKeyhole, LogIn, Mail, MapPin, Menu, MessageCircle, Plus, Search, Scissors,
  Send, ShieldCheck, SlidersHorizontal, Sparkles, Star, UserRound, X, Zap, Camera, ChartNoAxesColumnIncreasing,
} from "lucide-react";
import { categories, demoCentres } from "./data/demo-centres";
import { supabase, type CentreCourse, type TrainingCentre } from "./lib/supabase";

type Tab = "Home" | "Explore" | "Saved" | "Profile" | "Admin";
type FeeBand = "Any fee" | "Under ₹1,000" | "₹1,000–₹3,000" | "₹3,000–₹5,000" | "Above ₹5,000";
type Notice = { text: string; tone?: "success" | "error" };

const navItems = [
  { label: "Home" as const, icon: Laptop },
  { label: "Explore" as const, icon: Compass },
  { label: "Saved" as const, icon: Bookmark },
  { label: "Profile" as const, icon: UserRound },
];
const feeBands: FeeBand[] = ["Any fee", "Under ₹1,000", "₹1,000–₹3,000", "₹3,000–₹5,000", "Above ₹5,000"];
const categoryIcons: Record<string, typeof Laptop> = {
  laptop: Laptop, code: Code2, scissors: Scissors, sparkles: Sparkles, chef: CookingPot,
  chart: ChartNoAxesColumnIncreasing, message: MessageCircle, camera: Camera, zap: Zap,
};
const photo = (id: string, width = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
const money = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;
const distanceBetween = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const deltaLat = radians(lat2 - lat1);
  const deltaLon = radians(lon2 - lon1);
  const value = Math.sin(deltaLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(deltaLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
};
const loadStringList = (key: string) => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) && value.every((item) => typeof item === "string") ? value : [];
  } catch {
    return [];
  }
};

function App() {
  const [tab, setTab] = useState<Tab>("Home");
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("Coimbatore");
  const [category, setCategory] = useState("All skills");
  const [feeBand, setFeeBand] = useState<FeeBand>("Any fee");
  const [minFee, setMinFee] = useState("");
  const [maxFee, setMaxFee] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortNearest, setSortNearest] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>(() => loadStringList("skillflow:saved"));
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [selectedCentre, setSelectedCentre] = useState<TrainingCentre | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<"signin" | "update">("signin");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [profileRole, setProfileRole] = useState("user");
  const [loading, setLoading] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [liveCentres, setLiveCentres] = useState<TrainingCentre[]>([]);
  const [userCoordinates, setUserCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);

  useEffect(() => {
    localStorage.setItem("skillflow:saved", JSON.stringify(savedIds.filter((id) => id.startsWith("sample-"))));
  }, [savedIds]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) setNotice({ text: error.message, tone: "error" });
      if (active && data.session?.user) setUser({ id: data.session.user.id, email: data.session.user.email });
      if (active && !data.session) setSavedIds((current) => current.filter((id) => id.startsWith("sample-")));
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ? { id: session.user.id, email: session.user.email } : null);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") setSavedIds((current) => current.filter((id) => id.startsWith("sample-")));
      if (!session?.user) setProfileRole("user");
      if (event === "PASSWORD_RECOVERY") {
        setAuthInitialMode("update");
        setAuthOpen(true);
      }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!user || !supabase) return;
    void supabase.from("profiles").select("role").eq("id", user.id).single()
      .then(({ data, error }) => {
        if (error && error.code !== "PGRST116") setNotice({ text: error.message, tone: "error" });
        if (data?.role) setProfileRole(data.role);
      });
  }, [user]);

  useEffect(() => {
    if (!user || !supabase) return;
    void supabase.from("saved_centres").select("centre_id").eq("user_id", user.id)
      .then(({ data, error }) => {
        if (error) { setNotice({ text: `Could not sync saved centres: ${error.message}`, tone: "error" }); return; }
        if (data) setSavedIds((current) => [...new Set([...current, ...data.map((item) => item.centre_id)])]);
      });
  }, [user]);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    const loadVerifiedCentres = async () => {
      const { data, error } = await client.from("training_centres")
        .select("id,name,address,city,area,latitude,longitude,phone,whatsapp,facilities,certificate,verified,updated_at,courses(id,title,fee,duration,timings,eligibility,categories(name)),reviews(rating)")
        .eq("verified", true);
      if (error) {
        if (active) setNotice({ text: `Could not load verified centres: ${error.message}`, tone: "error" });
        return;
      }
      if (!active || !data) return;
      const rows = data as unknown as Array<{
        id: string; name: string; address: string; city: string; area: string;
        latitude: number | null; longitude: number | null; phone: string | null;
        whatsapp: string | null; facilities: string[]; certificate: string | null; verified: boolean; updated_at: string;
        courses: Array<{ id: string; title: string; fee: number; duration: string; timings: string | null; eligibility: string | null; categories: { name: string } | null }>;
        reviews: Array<{ rating: number }>;
      }>;
      setLiveCentres(rows.map((centre) => ({
        ...centre,
        source: "database",
        updatedAt: centre.updated_at,
        distance: null,
        rating: centre.reviews.length ? centre.reviews.reduce((sum, review) => sum + review.rating, 0) / centre.reviews.length : null,
        reviewCount: centre.reviews.length,
        courses: centre.courses.map((course) => ({
          id: course.id, title: course.title, fee: course.fee, duration: course.duration,
          timing: course.timings ?? "Contact centre for timings",
          eligibility: course.eligibility ?? "Contact centre for eligibility",
          category: course.categories?.name ?? "Other",
        })),
        tags: [],
        image: "photo-1522202176988-66273c2fd55f",
        facilities: centre.facilities ?? [],
        certificate: centre.certificate ?? "Contact centre for certificate details",
        phone: centre.phone ?? "",
        whatsapp: centre.whatsapp ?? "",
      })));
    };
    void loadVerifiedCentres();
    window.addEventListener("skillflow:centres-updated", loadVerifiedCentres);
    return () => { active = false; window.removeEventListener("skillflow:centres-updated", loadVerifiedCentres); };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const allCentres = useMemo(() => [
    ...demoCentres,
    ...liveCentres.map((centre) => ({
      ...centre,
      distance: userCoordinates && centre.latitude != null && centre.longitude != null
        ? distanceBetween(userCoordinates.latitude, userCoordinates.longitude, centre.latitude, centre.longitude)
        : null,
    })),
  ], [liveCentres, userCoordinates]);

  const centreList = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return allCentres
      .filter((centre) => centre.city === city || city === "All locations")
      .filter((centre) => category === "All skills" || centre.courses.some((course) => course.category === category))
      .filter((centre) => !needle || [centre.name, centre.city, centre.area, ...centre.courses.map((course) => `${course.title} ${course.category}`)]
        .join(" ").toLowerCase().includes(needle))
      .filter((centre) => centre.courses.some((course) => {
        if (feeBand === "Under ₹1,000") return course.fee < 1000;
        if (feeBand === "₹1,000–₹3,000") return course.fee >= 1000 && course.fee <= 3000;
        if (feeBand === "₹3,000–₹5,000") return course.fee > 3000 && course.fee <= 5000;
        if (feeBand === "Above ₹5,000") return course.fee > 5000;
        return true;
      }))
      .filter((centre) => centre.courses.some((course) => (!minFee || course.fee >= Number(minFee)) && (!maxFee || course.fee <= Number(maxFee))))
      .sort((a, b) => sortNearest
        ? (a.distance ?? Number.POSITIVE_INFINITY) - (b.distance ?? Number.POSITIVE_INFINITY)
        : Number(b.tags.includes("Popular")) - Number(a.tags.includes("Popular")));
  }, [allCentres, category, city, feeBand, maxFee, minFee, query, sortNearest]);

  const savedCentres = allCentres.filter((centre) => savedIds.includes(centre.id));
  const comparedCentres = allCentres.filter((centre) => compareIds.includes(centre.id));
  const toggleSaved = (id: string) => {
    const removing = savedIds.includes(id);
    setSavedIds((current) => removing ? current.filter((saved) => saved !== id) : [...current, id]);
    if (!id.startsWith("sample-") && supabase && user) {
      const request = removing
        ? supabase.from("saved_centres").delete().eq("user_id", user.id).eq("centre_id", id)
        : supabase.from("saved_centres").insert({ user_id: user.id, centre_id: id });
      void request.then(({ error }) => {
        if (error) {
          setSavedIds((current) => removing ? [...current, id] : current.filter((saved) => saved !== id));
          setNotice({ text: `Couldn't sync saved centre: ${error.message}`, tone: "error" });
        }
      });
    }
    setNotice({ text: removing ? "Removed from your saved list." : user && !id.startsWith("sample-") ? "Saved to your account." : "Saved on this device." });
  };
  const toggleCompare = (id: string) => {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) {
        setNotice({ text: "Compare up to 3 centres at a time.", tone: "error" });
        return current;
      }
      return [...current, id];
    });
  };
  const chooseCategory = (value: string) => {
    setCategory(value);
    setTab("Explore");
  };
  const locateMe = () => {
    if (!navigator.geolocation) {
      setNotice({ text: "Location is not available in this browser.", tone: "error" });
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUserCoordinates({ latitude: coords.latitude, longitude: coords.longitude });
        const nearest = [...demoCentres].sort((a, b) => {
          const score = (centre: TrainingCentre) => Math.abs(coords.latitude - ({ Coimbatore: 11.0168, Chennai: 13.0827, Tiruppur: 11.1085, Erode: 11.3410 }[centre.city as "Coimbatore" | "Chennai" | "Tiruppur" | "Erode"] ?? 0))
            + Math.abs(coords.longitude - ({ Coimbatore: 76.9558, Chennai: 80.2707, Tiruppur: 77.3411, Erode: 77.7172 }[centre.city as "Coimbatore" | "Chennai" | "Tiruppur" | "Erode"] ?? 0));
          return score(a) - score(b);
        })[0];
        setCity(nearest.city);
        setLoading(false);
        setNotice({ text: `Showing sample listings near ${nearest.city}.` });
      },
      (error) => {
        setLoading(false);
        setNotice({ text: error.code === error.PERMISSION_DENIED ? "Location access was declined. Choose a city instead." : "Couldn't determine your location. Choose a city instead.", tone: "error" });
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  };

  const openExplore = () => { setTab("Explore"); setCategory("All skills"); };
  const openAdmin = () => {
    if (profileRole !== "admin") {
      setNotice({ text: "Admin access is restricted to authorised accounts.", tone: "error" });
      return;
    }
    setTab("Admin");
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-ink">
      <header className="sticky top-0 z-30 border-b border-[#e9edf4] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between px-5 md:px-8">
          <button className="flex items-center gap-2.5" onClick={() => setTab("Home")} aria-label="SkillFlow home">
            <span className="grid h-10 w-10 place-items-center rounded-[13px] bg-blue-600 text-white shadow-sm"><GraduationCap size={23} strokeWidth={2.2} /></span>
            <span className="font-display text-[21px] font-extrabold tracking-[-.7px]">skill<span className="text-blue-600">flow</span></span>
          </button>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {navItems.map(({ label, icon: Icon }) => (
              <button key={label} onClick={() => setTab(label)} className={`nav-link ${tab === label ? "nav-link-active" : ""}`}>
                <Icon size={17} strokeWidth={2} /><span>{label}</span>
                {label === "Saved" && savedIds.length > 0 && <span className="nav-count">{savedIds.length}</span>}
              </button>
            ))}
            {profileRole === "admin" && <button className={`nav-link ${tab === "Admin" ? "nav-link-active" : ""}`} onClick={openAdmin}><ShieldCheck size={17} />Admin</button>}
          </nav>
          <div className="flex items-center gap-2.5">
            <button onClick={locateMe} className="hidden items-center gap-2 rounded-xl border border-[#e8edf5] px-3 py-2 text-[13px] font-semibold text-slate-600 hover:bg-slate-50 sm:flex" aria-label="Use my current location">
              <MapPin size={15} className="text-blue-600" />{city}<ChevronDown size={14} className="text-slate-400" />
            </button>
            <button onClick={() => setTab("Profile")} className="grid h-10 w-10 place-items-center rounded-full bg-[#edf3ff] text-blue-700 hover:bg-blue-100" aria-label="Open profile">
              <UserRound size={19} />
            </button>
            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="grid h-10 w-10 place-items-center rounded-xl text-slate-500 md:hidden" aria-label="Toggle navigation"><Menu size={21} /></button>
          </div>
        </div>
        {mobileMenuOpen && <div className="flex gap-2 overflow-auto border-t border-slate-100 px-4 py-2 md:hidden">{navItems.map(({ label, icon: Icon }) => <button key={label} onClick={() => { setTab(label); setMobileMenuOpen(false); }} className={`nav-link ${tab === label ? "nav-link-active" : ""}`}><Icon size={16} />{label}</button>)}</div>}
      </header>

      <main className="mx-auto max-w-[1440px] px-5 pb-28 pt-7 md:px-8 md:pb-12 md:pt-9">
        {tab === "Home" && <HomePage city={city} setCity={setCity} query={query} setQuery={setQuery} locateMe={locateMe} loading={loading} onExplore={openExplore} onCategory={chooseCategory} onOpen={setSelectedCentre} onSave={toggleSaved} savedIds={savedIds} onCompare={toggleCompare} compareIds={compareIds} centres={centreList} showAll={showAll} setShowAll={setShowAll} verifiedCount={liveCentres.length} />}
        {tab === "Explore" && <ExplorePage query={query} setQuery={setQuery} category={category} setCategory={setCategory} city={city} setCity={setCity} feeBand={feeBand} setFeeBand={setFeeBand} minFee={minFee} setMinFee={setMinFee} maxFee={maxFee} setMaxFee={setMaxFee} filtersOpen={filtersOpen} setFiltersOpen={setFiltersOpen} sortNearest={sortNearest} setSortNearest={setSortNearest} centres={centreList} onOpen={setSelectedCentre} onSave={toggleSaved} savedIds={savedIds} onCompare={toggleCompare} compareIds={compareIds} onLocate={locateMe} />}
        {tab === "Saved" && <SavedPage centres={savedCentres} onExplore={openExplore} onOpen={setSelectedCentre} onSave={toggleSaved} savedIds={savedIds} onCompare={toggleCompare} compareIds={compareIds} />}
        {tab === "Profile" && <ProfilePage user={user} role={profileRole} onAuth={() => setAuthOpen(true)} onAdmin={openAdmin} savedCount={savedIds.length} onSignOut={async () => {
          if (!supabase) return;
          const { error } = await supabase.auth.signOut();
          setNotice(error ? { text: error.message, tone: "error" } : { text: "You’ve been signed out." });
          setProfileRole("user");
        }} />}
        {tab === "Admin" && <AdminPage role={profileRole} onNotice={setNotice} />}
      </main>

      <MobileNav tab={tab} setTab={setTab} savedCount={savedIds.length} />
      {comparedCentres.length > 0 && <CompareTray centres={comparedCentres} onRemove={toggleCompare} onClear={() => setCompareIds([])} />}
      {selectedCentre && <CentreDialog centre={selectedCentre} onClose={() => setSelectedCentre(null)} isSaved={savedIds.includes(selectedCentre.id)} onSave={() => toggleSaved(selectedCentre.id)} isCompared={compareIds.includes(selectedCentre.id)} onCompare={() => toggleCompare(selectedCentre.id)} user={user} onAuth={() => setAuthOpen(true)} onNotice={setNotice} />}
      {authOpen && <AuthDialog initialMode={authInitialMode} onClose={() => { setAuthOpen(false); setAuthInitialMode("signin"); }} onNotice={setNotice} onSignedIn={(id, email) => setUser({ id, email })} />}
      {notice && <div role="status" className={`toast ${notice.tone === "error" ? "toast-error" : ""}`}>{notice.tone === "error" ? <CircleHelp size={18} /> : <Check size={18} />}<span>{notice.text}</span><button onClick={() => setNotice(null)} aria-label="Dismiss"><X size={15} /></button></div>}
    </div>
  );
}

function HomePage(props: {
  city: string; setCity: (city: string) => void; query: string; setQuery: (query: string) => void;
  locateMe: () => void; loading: boolean; onExplore: () => void; onCategory: (category: string) => void;
  onOpen: (centre: TrainingCentre) => void; onSave: (id: string) => void; savedIds: string[];
  onCompare: (id: string) => void; compareIds: string[]; centres: TrainingCentre[];
  showAll: boolean; setShowAll: (show: boolean) => void; verifiedCount: number;
}) {
  const featured = props.centres.slice(0, props.showAll ? 6 : 3);
  return (
    <>
      <div className="sample-banner"><span className="sample-dot" /><span>{props.verifiedCount > 0 ? <><b>{props.verifiedCount} verified {props.verifiedCount === 1 ? "centre" : "centres"}</b> · Sample listings and their fees or distances are illustrative, not verified.</> : <><b>Preview mode</b> · Sample listings, fees and distances for demonstration only. Not independently verified.</>}</span><button onClick={props.onExplore}>How this works <ArrowRight size={14} /></button></div>
      <section className="hero-panel mt-6">
        <div className="relative z-10 max-w-[630px]">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.13em] text-blue-50"><Sparkles size={14} />Skills that move you forward</div>
          <h1 className="font-display text-[36px] font-extrabold leading-[1.13] tracking-[-1.2px] text-white sm:text-[47px]">Your next skill is<br className="hidden sm:block" /> closer than you think.</h1>
          <p className="mt-4 max-w-[490px] text-[15px] leading-7 text-blue-100/90">Discover local training, compare fees, and find a course that fits your goals and your budget.</p>
          <div className="mt-7 flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-lg sm:flex-row sm:items-center">
            <Search size={19} className="ml-3 hidden shrink-0 text-slate-400 sm:block" />
            <input value={props.query} onChange={(event) => props.setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") props.onExplore(); }} placeholder="What would you like to learn?" className="h-12 min-w-0 flex-1 border-0 bg-transparent px-3 text-[14px] text-ink outline-none placeholder:text-slate-400 sm:px-1" aria-label="Search courses or training centres" />
            <div className="flex gap-2">
              <label className="flex h-11 flex-1 items-center gap-2 rounded-xl bg-[#f5f7fb] px-3 text-[13px] font-semibold text-slate-700 sm:flex-none">
                <MapPin size={15} className="text-blue-600" />
                <select value={props.city} onChange={(event) => props.setCity(event.target.value)} className="max-w-[145px] appearance-none bg-transparent outline-none" aria-label="Select city">
                  {["Coimbatore", "Chennai", "Tiruppur", "Erode", "All locations"].map((item) => <option key={item}>{item}</option>)}
                </select>
                <ChevronDown size={14} className="text-slate-400" />
              </label>
              <button onClick={props.onExplore} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-[13px] font-bold text-white transition hover:bg-blue-700">Find a course <ArrowRight size={16} /></button>
            </div>
          </div>
          <button onClick={props.locateMe} disabled={props.loading} className="mt-4 inline-flex items-center gap-2 text-[12px] font-semibold text-blue-100 hover:text-white">
            {props.loading ? <LoaderCircle size={14} className="animate-spin" /> : <Crosshair size={14} />} Use my current location
          </button>
        </div>
        <div className="hero-decoration" aria-hidden="true"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-orbit orbit-three" /><div className="hero-cap"><GraduationCap size={77} strokeWidth={1.3} /></div><div className="hero-star star-a">✳</div><div className="hero-star star-b">✦</div><div className="hero-star star-c">✣</div></div>
      </section>

      <section className="mt-10">
        <SectionHeading eyebrow="Start exploring" title="What do you want to learn?" action="See all skills" onAction={props.onExplore} />
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9">
          {categories.map((item) => {
            const Icon = categoryIcons[item.icon] ?? Sparkles;
            return <button key={item.name} onClick={() => props.onCategory(item.name)} className="category-card group">
              <span className={`category-icon icon-${item.color}`}><Icon size={21} strokeWidth={1.8} /></span>
              <span className="text-left text-[12px] font-bold leading-[1.35] text-slate-700">{item.name}</span>
              <ArrowRight size={14} className="category-arrow" />
            </button>;
          })}
        </div>
      </section>

      <section className="mt-11">
        <SectionHeading eyebrow="Picked for you" title="Discover training nearby" action="View all centres" onAction={props.onExplore} />
        <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {featured.length > 0 ? featured.map((centre) => <CentreCard key={centre.id} centre={centre} onOpen={props.onOpen} onSave={props.onSave} saved={props.savedIds.includes(centre.id)} onCompare={props.onCompare} compared={props.compareIds.includes(centre.id)} />) : <EmptyState title="No sample centres match" description="Try another city or browse all locations to see the preview listings." actionLabel="Explore all" onAction={props.onExplore} />}
        </div>
        {props.centres.length > 3 && <button onClick={() => props.setShowAll(!props.showAll)} className="mx-auto mt-6 flex items-center gap-2 rounded-xl border border-[#e3eaf4] bg-white px-5 py-2.5 text-[13px] font-bold text-slate-600 hover:border-blue-200 hover:text-blue-700">{props.showAll ? "Show fewer" : "Show more nearby"}<ChevronDown size={15} className={props.showAll ? "rotate-180" : ""} /></button>}
      </section>

      <section className="mt-11 grid gap-4 md:grid-cols-3">
        <ValueCard icon={<SlidersHorizontal size={19} />} title="Compare with confidence" text="See course fees and duration side by side before you decide." />
        <ValueCard icon={<MapPin size={19} />} title="Find your local fit" text="Explore sample listings in Coimbatore, Chennai, Tiruppur and Erode." />
        <ValueCard icon={<ShieldCheck size={19} />} title="Know what’s verified" text="Listings are clearly marked; sample details are never shown as verified." />
      </section>
    </>
  );
}

function ExplorePage(props: {
  query: string; setQuery: (value: string) => void; category: string; setCategory: (value: string) => void;
  city: string; setCity: (value: string) => void; feeBand: FeeBand; setFeeBand: (value: FeeBand) => void;
  minFee: string; setMinFee: (value: string) => void; maxFee: string; setMaxFee: (value: string) => void;
  filtersOpen: boolean; setFiltersOpen: (value: boolean) => void; sortNearest: boolean; setSortNearest: (value: boolean) => void;
  centres: TrainingCentre[]; onOpen: (centre: TrainingCentre) => void; onSave: (id: string) => void;
  savedIds: string[]; onCompare: (id: string) => void; compareIds: string[]; onLocate: () => void;
}) {
  const clearFilters = () => { props.setCategory("All skills"); props.setFeeBand("Any fee"); props.setMinFee(""); props.setMaxFee(""); props.setQuery(""); };
  const matchesActiveCourseFilters = (course: CentreCourse) => {
    if (props.category !== "All skills" && course.category !== props.category) return false;
    if (props.feeBand === "Under ₹1,000" && course.fee >= 1000) return false;
    if (props.feeBand === "₹1,000–₹3,000" && (course.fee < 1000 || course.fee > 3000)) return false;
    if (props.feeBand === "₹3,000–₹5,000" && (course.fee <= 3000 || course.fee > 5000)) return false;
    if (props.feeBand === "Above ₹5,000" && course.fee <= 5000) return false;
    return (!props.minFee || course.fee >= Number(props.minFee)) && (!props.maxFee || course.fee <= Number(props.maxFee));
  };
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Explore local learning</p><h1 className="page-title">Find your next course</h1><p className="mt-2 text-[14px] text-slate-500">Browse verified listings and clearly labelled sample previews.</p></div>
        <button onClick={props.onLocate} className="button-outline"><Crosshair size={16} />Near my location</button>
      </div>
      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#e7ebf2] bg-white p-3 shadow-card md:flex-row">
        <label className="flex h-11 flex-1 items-center gap-2 rounded-xl bg-[#f6f8fb] px-3"><Search size={17} className="text-slate-400" /><input value={props.query} onChange={(event) => props.setQuery(event.target.value)} placeholder="Search a skill, course or centre" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" aria-label="Search" />{props.query && <button onClick={() => props.setQuery("")} aria-label="Clear search"><X size={15} /></button>}</label>
        <label className="filter-select"><MapPin size={15} className="text-blue-600" /><select value={props.city} onChange={(event) => props.setCity(event.target.value)} aria-label="Filter by city">{["Coimbatore", "Chennai", "Tiruppur", "Erode", "All locations"].map((city) => <option key={city}>{city}</option>)}</select><ChevronDown size={14} /></label>
        <button onClick={() => props.setFiltersOpen(!props.filtersOpen)} className={`button-outline ${props.filtersOpen ? "border-blue-300 bg-blue-50 text-blue-700" : ""}`}><ListFilter size={16} />Filters</button>
      </div>
      {props.filtersOpen && <div className="mt-3 grid gap-4 rounded-2xl border border-[#e7ebf2] bg-white p-5 shadow-card sm:grid-cols-2 lg:grid-cols-3">
        <label className="field-label">Skill category<select className="form-input" value={props.category} onChange={(event) => props.setCategory(event.target.value)}><option>All skills</option>{categories.map((item) => <option key={item.name}>{item.name}</option>)}</select></label>
        <label className="field-label">Course fee range<select className="form-input" value={props.feeBand} onChange={(event) => props.setFeeBand(event.target.value as FeeBand)}>{feeBands.map((band) => <option key={band}>{band}</option>)}</select></label>
        <div className="field-label">Custom fee (₹)<div className="mt-2 flex items-center gap-2"><input type="number" min="0" value={props.minFee} onChange={(event) => props.setMinFee(event.target.value)} placeholder="Min" className="form-input mt-0" /><span className="text-slate-400">–</span><input type="number" min="0" value={props.maxFee} onChange={(event) => props.setMaxFee(event.target.value)} placeholder="Max" className="form-input mt-0" /></div></div>
        <div className="sm:col-span-2 lg:col-span-3"><button onClick={clearFilters} className="text-[12px] font-bold text-blue-700 hover:underline">Clear all filters</button></div>
      </div>}
      <div className="mt-6 flex items-center justify-between">
        <p className="text-[13px] text-slate-500"><b className="text-ink">{props.centres.length}</b> {props.centres.length === 1 ? "centre" : "centres"} found <span className="text-slate-400">· {props.city === "All locations" ? "Tamil Nadu" : props.city}</span></p>
        <button className="flex items-center gap-2 text-[12px] font-semibold text-slate-500 hover:text-blue-700" onClick={() => props.setSortNearest(!props.sortNearest)}><ArrowDownUp size={14} />{props.sortNearest ? "Nearest first" : "Recommended"}</button>
      </div>
      <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {props.centres.map((centre) => <CentreCard key={centre.id} centre={centre} courseFilter={matchesActiveCourseFilters} onOpen={props.onOpen} onSave={props.onSave} saved={props.savedIds.includes(centre.id)} onCompare={props.onCompare} compared={props.compareIds.includes(centre.id)} />)}
      </div>
      {props.centres.length === 0 && <EmptyState title="No centres found" description="Try a different search, city or fee range. Sample listings cover a small selection of courses." actionLabel="Clear filters" onAction={clearFilters} />}
      <p className="mt-8 text-center text-[11px] text-slate-400">Sample listings are illustrative. Verified listings are reviewed by an administrator; confirm fees, schedules and availability with providers.</p>
    </>
  );
}

function CentreCard(props: { centre: TrainingCentre; courseFilter?: (course: CentreCourse) => boolean; onOpen: (centre: TrainingCentre) => void; onSave: (id: string) => void; saved: boolean; onCompare: (id: string) => void; compared: boolean }) {
  const { centre } = props;
  const matchingCourses = centre.courses.filter((course) => props.courseFilter?.(course) ?? true);
  const startingFee = Math.min(...matchingCourses.map((course) => course.fee));
  return (
    <article className="centre-card">
      <button onClick={() => props.onOpen(centre)} className="centre-image-wrap" aria-label={`View ${centre.name} details`}>
        <img src={photo(centre.image, 700)} alt="" className="centre-image" loading="lazy" />
        {centre.source === "sample" && <span className="sample-chip">SAMPLE</span>}
        <span className="image-location"><MapPin size={13} />{centre.area}, {centre.city}</span>
      </button>
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <button onClick={() => props.onOpen(centre)} className="text-left font-display text-[17px] font-bold leading-snug text-ink hover:text-blue-700">{centre.name}</button>
          <button onClick={() => props.onSave(centre.id)} aria-label={props.saved ? "Remove saved centre" : "Save centre"} className={`icon-button ${props.saved ? "text-rose-500" : ""}`}><Heart size={18} fill={props.saved ? "currentColor" : "none"} /></button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500"><span className="inline-flex items-center gap-1"><MapPin size={13} />{centre.distance == null ? "Distance unavailable" : `${centre.distance.toFixed(1)} km away${centre.source === "sample" ? " · Approx." : ""}`}</span><span className="inline-flex items-center gap-1"><Star size={13} className="text-amber-500" />{centre.rating == null ? "Not yet rated" : `${centre.rating.toFixed(1)} · ${centre.reviewCount ?? 0} reviews`}</span></div>
        <div className="mt-4 flex flex-wrap gap-1.5">{centre.tags.map((tag) => <span key={tag} className="tag-pill">{tag}</span>)}{centre.verified && <span className="tag-pill tag-verified"><BadgeCheck size={12} />Verified</span>}</div>
        <div className="mt-4 flex items-end justify-between border-t border-[#edf0f5] pt-3.5">
          <div><p className="text-[10px] font-semibold uppercase tracking-[.08em] text-slate-400">Courses from {centre.source === "sample" && <span>(sample)</span>}</p><p className="mt-0.5 font-display text-[20px] font-extrabold text-blue-700">{money(startingFee)}<span className="ml-1 text-[11px] font-medium text-slate-400">onwards</span></p></div>
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-blue-700"><input type="checkbox" className="accent-blue-600" checked={props.compared} onChange={() => props.onCompare(centre.id)} />Compare</label>
        </div>
        <button onClick={() => props.onOpen(centre)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#e5ebf5] py-2.5 text-[12px] font-bold text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">View courses & details <ArrowRight size={14} /></button>
      </div>
    </article>
  );
}

function SavedPage(props: { centres: TrainingCentre[]; onExplore: () => void; onOpen: (centre: TrainingCentre) => void; onSave: (id: string) => void; savedIds: string[]; onCompare: (id: string) => void; compareIds: string[] }) {
  return <><p className="eyebrow">Your shortlist</p><h1 className="page-title">Saved centres</h1><p className="mt-2 text-[14px] text-slate-500">Your saved centres stay on this device.</p>
    {props.centres.length ? <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{props.centres.map((centre) => <CentreCard key={centre.id} centre={centre} onOpen={props.onOpen} onSave={props.onSave} saved={props.savedIds.includes(centre.id)} onCompare={props.onCompare} compared={props.compareIds.includes(centre.id)} />)}</div> : <EmptyState title="Your shortlist is ready" description="Save a centre you like and it’ll be waiting for you here." actionLabel="Explore centres" onAction={props.onExplore} />}
  </>;
}

function ProfilePage(props: { user: { id: string; email?: string } | null; role: string; onAuth: () => void; onAdmin: () => void; savedCount: number; onSignOut: () => Promise<void> }) {
  return <div className="mx-auto max-w-[760px]"><p className="eyebrow">Your SkillFlow account</p><h1 className="page-title">Profile & preferences</h1>
    <div className="mt-6 rounded-[22px] border border-[#e8edf4] bg-white p-6 shadow-card sm:p-8">
      <div className="flex items-center gap-4"><div className="grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-700"><UserRound size={26} /></div><div><h2 className="font-display text-[19px] font-bold">{props.user ? "Welcome to SkillFlow" : "Your learning journey starts here"}</h2><p className="mt-1 text-[13px] text-slate-500">{props.user?.email ?? "Sign in to save your progress across devices."}</p></div></div>
      {!props.user && <div className="mt-6 rounded-xl bg-blue-50 p-4 text-[13px] leading-6 text-blue-800"><b>Sign in securely</b><br />Create an account to send enquiries, share course reviews and sync verified saved centres. Sample saves remain on this device.</div>}
      <div className="mt-6 grid gap-3 sm:grid-cols-2"><div className="profile-stat"><Bookmark size={18} className="text-blue-600" /><span><b>{props.savedCount}</b><small>{props.user ? "Saved centres in your account" : "Saved on this device"}</small></span></div><div className="profile-stat"><ShieldCheck size={18} className="text-emerald-600" /><span><b>{props.user ? "Connected" : "Preview mode"}</b><small>{supabase ? "Supabase authentication" : "Connect Supabase to enable accounts"}</small></span></div></div>
      <div className="mt-6 flex flex-wrap gap-3">{props.user ? <button className="button-outline" onClick={() => void props.onSignOut()}><LogIn size={15} />Sign out</button> : <button onClick={props.onAuth} className="button-primary"><LogIn size={16} />Sign in or create account</button>}{props.role === "admin" && <button onClick={props.onAdmin} className="button-outline"><ShieldCheck size={16} />Open admin dashboard</button>}</div>
    </div>
    <div className="mt-5 rounded-2xl border border-[#e8edf4] bg-white p-5"><h3 className="font-display text-[15px] font-bold">About preview listings</h3><p className="mt-2 text-[13px] leading-6 text-slate-500">Centre names, addresses, contact details, course fees, durations and distances are sample data for interface demonstration. They must be confirmed by an administrator before being treated as real-world information.</p></div>
    <button className="mt-5 flex items-center gap-2 text-[12px] font-semibold text-slate-500 hover:text-blue-700"><CircleHelp size={15} />Privacy and support</button>
  </div>;
}

function CentreDialog(props: { centre: TrainingCentre; onClose: () => void; isSaved: boolean; onSave: () => void; isCompared: boolean; onCompare: () => void; user: { id: string; email?: string } | null; onAuth: () => void; onNotice: (notice: Notice) => void }) {
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [rating, setRating] = useState("5");
  const [feedback, setFeedback] = useState("");
  const submitEnquiry = async (event: FormEvent) => {
    event.preventDefault();
    if (!props.user) { props.onAuth(); return; }
    if (props.centre.source === "sample") { props.onNotice({ text: "Sample listings are not connected to a provider. Try a verified centre for live enquiries.", tone: "error" }); return; }
    if (!message.trim()) { props.onNotice({ text: "Add a short message before sending.", tone: "error" }); return; }
    if (!supabase) {
      props.onNotice({ text: "Connect Supabase to send and securely store enquiries.", tone: "error" });
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("enquiries").insert({ user_id: props.user.id, centre_id: props.centre.id, message: message.trim() });
    setSubmitting(false);
    if (error) { props.onNotice({ text: error.message, tone: "error" }); return; }
    setMessage(""); setEnquiryOpen(false);
    props.onNotice({ text: "Your enquiry has been sent to the centre." });
  };
  const submitReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!props.user) { props.onAuth(); return; }
    if (props.centre.source === "sample") { props.onNotice({ text: "Reviews can only be submitted for a verified centre.", tone: "error" }); return; }
    if (!supabase) { props.onNotice({ text: "Connect Supabase to securely submit a review.", tone: "error" }); return; }
    const { error } = await supabase.from("reviews").upsert({ user_id: props.user.id, centre_id: props.centre.id, rating: Number(rating), body: feedback.trim() || null }, { onConflict: "user_id,centre_id" });
    if (error) props.onNotice({ text: error.message, tone: "error" });
    else { setFeedback(""); setReviewOpen(false); props.onNotice({ text: "Thanks! Your review was submitted." }); }
  };
  return <Modal onClose={props.onClose} wide>
    <div className="relative h-48 overflow-hidden sm:h-56"><img src={photo(props.centre.image, 1100)} alt="" className="h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 to-transparent" /><button className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-slate-600 hover:bg-white" onClick={props.onClose} aria-label="Close details"><X size={18} /></button><div className="absolute bottom-4 left-5 text-white sm:left-7"><span className="mb-2 inline-flex rounded-md bg-amber-300 px-2 py-1 text-[9px] font-extrabold tracking-[.12em] text-amber-950">SAMPLE LISTING</span><h2 className="font-display text-[23px] font-extrabold sm:text-[29px]">{props.centre.name}</h2><p className="mt-1 flex items-center gap-1.5 text-[12px] text-white/85"><MapPin size={13} />{props.centre.address}</p></div></div>
    <div className="p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-[12px] text-slate-500">{props.centre.source === "sample" ? `Sample listing · Not verified · Approx. distance ${props.centre.distance?.toFixed(1) ?? "unavailable"} km` : `Verified listing${props.centre.distance == null ? "" : ` · Approx. ${props.centre.distance.toFixed(1)} km away`}${props.centre.updatedAt ? ` · Updated ${new Date(props.centre.updatedAt).toLocaleDateString()}` : ""}`}</p><div className="flex gap-2"><button onClick={props.onSave} className="button-outline px-3"><Heart size={15} fill={props.isSaved ? "currentColor" : "none"} className={props.isSaved ? "text-rose-500" : ""} />{props.isSaved ? "Saved" : "Save"}</button><button onClick={props.onCompare} className="button-outline px-3"><ArrowDownUp size={15} />{props.isCompared ? "Comparing" : "Compare"}</button></div></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">{props.centre.courses.map((course) => <CourseCard key={course.id} course={course} sample={props.centre.source === "sample"} />)}</div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2"><div><h3 className="text-[13px] font-bold">Facilities</h3><div className="mt-2 flex flex-wrap gap-1.5">{props.centre.facilities.map((facility) => <span key={facility} className="tag-pill">{facility}</span>)}</div><p className="mt-3 text-[12px] text-slate-500">{props.centre.certificate}</p></div><div><h3 className="text-[13px] font-bold">Location & contact</h3><p className="mt-2 text-[12px] leading-5 text-slate-500">{props.centre.address}</p>{props.centre.source === "sample" ? <p className="mt-1 text-[11px] text-amber-700">Sample contact and location details — not confirmed.</p> : <div className="mt-3 flex flex-wrap gap-2"><a className="contact-link" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(props.centre.address)}`} target="_blank" rel="noreferrer"><MapPin size={14} />Directions</a>{props.centre.phone && <a className="contact-link" href={`tel:${props.centre.phone}`}><span>☎</span>Call</a>}{props.centre.whatsapp && <a className="contact-link" href={`https://wa.me/${props.centre.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer"><MessageCircle size={14} />WhatsApp</a>}</div>}</div></div>
      {props.centre.source === "database" && import.meta.env.VITE_GOOGLE_MAPS_API_KEY && <iframe title={`Map showing ${props.centre.name}`} className="mt-5 h-52 w-full rounded-xl border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps/embed/v1/place?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}&q=${encodeURIComponent(props.centre.latitude != null && props.centre.longitude != null ? `${props.centre.latitude},${props.centre.longitude}` : props.centre.address)}`} />}
      <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-[11px] leading-5 text-slate-500">{props.centre.source === "sample" ? "Provider details, prices, course schedules and certificates are illustrative and should be confirmed directly before enrolment." : "Verified listing. Confirm current fees, availability and schedule directly with the provider before enrolment."}</div>
      <div className="mt-5 flex flex-wrap gap-2"><button onClick={() => setEnquiryOpen(!enquiryOpen)} className="button-primary"><Send size={15} />Enquire now</button><button onClick={() => setReviewOpen(!reviewOpen)} className="button-outline"><Star size={15} />Write a review</button></div>
      {enquiryOpen && <form onSubmit={(event) => void submitEnquiry(event)} className="mt-4 rounded-xl bg-blue-50 p-4"><label className="field-label">Your enquiry<textarea required maxLength={1000} rows={3} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask about course availability, fees or timings…" className="form-input resize-y" /></label><div className="mt-3 flex items-center justify-between"><span className="text-[11px] text-slate-500">{props.user ? "Sent securely to the provider" : "Sign in to send an enquiry"}</span><button disabled={submitting} className="button-primary">{submitting ? <LoaderCircle size={15} className="animate-spin" /> : <Send size={15} />}Send enquiry</button></div></form>}
      {reviewOpen && <form onSubmit={(event) => void submitReview(event)} className="mt-4 rounded-xl bg-amber-50 p-4"><label className="field-label">Rating<select value={rating} onChange={(event) => setRating(event.target.value)} className="form-input"><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Could be better</option><option value="1">1 — Poor</option></select></label><label className="field-label mt-3">Feedback<textarea maxLength={1000} rows={3} value={feedback} onChange={(event) => setFeedback(event.target.value)} placeholder="Share your experience (optional)" className="form-input resize-y" /></label><button className="button-primary mt-3"><Star size={15} />Submit review</button></form>}
    </div>
  </Modal>;
}

function CourseCard({ course, sample }: { course: CentreCourse; sample: boolean }) {
  return <div className="rounded-xl border border-[#e8edf4] p-4"><div className="flex items-start justify-between gap-2"><div><span className="text-[10px] font-bold uppercase tracking-[.08em] text-blue-600">{course.category}</span><h3 className="mt-1 font-display text-[14px] font-bold">{course.title}</h3></div><span className="rounded-lg bg-blue-50 px-2 py-1 text-[12px] font-extrabold text-blue-700">{money(course.fee)}{sample ? "*" : ""}</span></div><div className="mt-3 space-y-1.5 text-[11px] text-slate-500"><p className="flex gap-1.5"><Clock3 size={13} />{course.duration} · {course.timing}</p><p className="flex gap-1.5"><GraduationCap size={13} />{course.eligibility}</p></div>{sample && <p className="mt-2 text-[9px] text-slate-400">*Illustrative sample fee</p>}</div>;
}

function CompareTray(props: { centres: TrainingCentre[]; onRemove: (id: string) => void; onClear: () => void }) {
  const [expanded, setExpanded] = useState(false);
  return <div className="compare-tray">
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-700"><ArrowDownUp size={17} /></span><div><b className="text-[13px]">Compare centres <span className="text-blue-700">({props.centres.length}/3)</span></b><p className="text-[10px] text-slate-500">Sample data is labelled · live ratings when available</p></div></div><div className="flex items-center gap-2"><button onClick={props.onClear} className="text-[11px] font-semibold text-slate-500 hover:text-red-600">Clear</button><button onClick={() => setExpanded(!expanded)} className="button-primary px-3 py-2 text-[11px]">{expanded ? "Hide" : "Compare now"}<ChevronDown size={14} className={expanded ? "rotate-180" : ""} /></button></div></div>
    {expanded && <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-[11px]"><thead><tr className="border-b border-slate-100 text-slate-400"><th className="py-2 pr-3 font-semibold">Centre / comparison</th>{props.centres.map((centre) => <th key={centre.id} className="min-w-[135px] py-2 pr-3 font-semibold text-ink">{centre.name}<button onClick={() => props.onRemove(centre.id)} className="ml-2 text-slate-300 hover:text-red-500" aria-label={`Remove ${centre.name} from comparison`}><X size={12} /></button></th>)}</tr></thead><tbody>{["Starting fee", "Duration", "Approx. distance", "Rating", "Facilities", "Certificate"].map((label) => <tr key={label} className="border-b border-slate-50"><th className="py-2.5 pr-3 font-semibold text-slate-500">{label}</th>{props.centres.map((centre) => <td key={centre.id} className="py-2.5 pr-3 text-slate-600">{label === "Starting fee" ? `${money(Math.min(...centre.courses.map((item) => item.fee)))}${centre.source === "sample" ? " (sample)" : ""}` : label === "Duration" ? centre.courses[0]?.duration ?? "Unavailable" : label === "Approx. distance" ? centre.distance == null ? "Unavailable" : `${centre.distance.toFixed(1)} km${centre.source === "sample" ? " (sample)" : ""}` : label === "Rating" ? centre.rating == null ? "Not yet rated" : `${centre.rating.toFixed(1)} (${centre.reviewCount ?? 0})` : label === "Facilities" ? centre.facilities.slice(0, 2).join(", ") : centre.certificate}</td>)}</tr>)}</tbody></table></div>}
  </div>;
}

function AuthDialog(props: { initialMode: "signin" | "update"; onClose: () => void; onNotice: (notice: Notice) => void; onSignedIn: (id: string, email?: string) => void }) {
  const [mode, setMode] = useState<"signin" | "signup" | "reset" | "update">(props.initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) { props.onNotice({ text: "Authentication is not configured. Add your Supabase URL and anon key to .env.local.", tone: "error" }); return; }
    setPending(true);
    let authUser: { id: string; email?: string } | null = null;
    let authError: { message: string } | null = null;
    let confirmationRequired = false;
    if (mode === "reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` });
      authError = error;
    } else if (mode === "update") {
      const { data, error } = await supabase.auth.updateUser({ password });
      authUser = data.user;
      authError = error;
    } else if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({ email, password });
      authUser = data.user;
      confirmationRequired = !data.session;
      authError = error;
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      authUser = data.user;
      authError = error;
    }
    setPending(false);
    if (authError) { props.onNotice({ text: authError.message, tone: "error" }); return; }
    props.onClose();
    if (mode === "reset") { props.onNotice({ text: "If an account exists for that email, a reset link is on its way." }); return; }
    if (mode === "update") { props.onNotice({ text: "Your password has been updated." }); return; }
    if (mode === "signup" && confirmationRequired) { props.onNotice({ text: "Check your email to confirm your new account." }); return; }
    if (authUser) props.onSignedIn(authUser.id, authUser.email);
    props.onNotice({ text: mode === "signup" ? "Your account is ready." : "Welcome back!" });
  };
  return <Modal onClose={props.onClose}><div className="p-6 sm:p-8"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-700"><GraduationCap size={26} /></div><h2 className="mt-4 text-center font-display text-[22px] font-extrabold">{mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : mode === "update" ? "Choose a new password" : "Reset your password"}</h2><p className="mt-1 text-center text-[12px] text-slate-500">{mode === "signup" ? "Save courses and connect with training centres." : "Continue your learning journey with SkillFlow."}</p>
    {!supabase && <div className="mt-5 rounded-xl bg-amber-50 p-3 text-[11px] leading-5 text-amber-900">Sign-in needs your Supabase project settings. Set them in <code>.env.local</code> and apply the included database migration.</div>}
    <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-3">{mode !== "update" && <label className="field-label">Email address<div className="input-icon"><Mail size={16} /><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></div></label>}{mode !== "reset" && <label className="field-label">{mode === "update" ? "New password" : "Password"}<div className="input-icon"><LockKeyhole size={16} /><input type={visible ? "text" : "password"} minLength={8} autoComplete={mode === "signup" || mode === "update" ? "new-password" : "current-password"} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /><button type="button" onClick={() => setVisible(!visible)} className="text-[11px] font-semibold text-blue-700">{visible ? "Hide" : "Show"}</button></div></label>}
      {mode === "signin" && <button type="button" onClick={() => setMode("reset")} className="block text-left text-[11px] font-semibold text-blue-700 hover:underline">Forgot password?</button>}
      <button disabled={pending} className="button-primary w-full justify-center py-3">{pending ? <LoaderCircle size={16} className="animate-spin" /> : <LogIn size={16} />}{mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : mode === "update" ? "Update password" : "Send reset link"}</button>
    </form>
    {mode !== "update" && <p className="mt-5 text-center text-[12px] text-slate-500">{mode === "signin" ? "New to SkillFlow?" : "Remembered your password?"} <button onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="font-bold text-blue-700">{mode === "signin" ? "Create an account" : "Sign in"}</button></p>}
  </div></Modal>;
}

function AdminPage(props: { role: string; onNotice: (notice: Notice) => void }) {
  type Section = "centres" | "enquiries" | "reviews";
  type Course = { id: string; title: string; fee: number; duration: string; timings: string | null; eligibility: string | null };
  type Enquiry = { id: string; centre_id: string; message: string; status: string; created_at: string };
  type Review = { id: string; centre_id: string; rating: number; body: string | null; created_at: string };
  const [centres, setCentres] = useState<TrainingCentre[]>([]);
  const [section, setSection] = useState<Section>("centres");
  const [refreshKey, setRefreshKey] = useState(0);
  const [busy, setBusy] = useState(true);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [selectedCentreId, setSelectedCentreId] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseTitle, setCourseTitle] = useState("");
  const [courseCategory, setCourseCategory] = useState(categories[0].name);
  const [courseFee, setCourseFee] = useState("");
  const [courseDuration, setCourseDuration] = useState("");
  const [feeEdits, setFeeEdits] = useState<Record<string, string>>({});
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [editingCentre, setEditingCentre] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");

  useEffect(() => {
    let active = true;
    if (props.role !== "admin" || !supabase) { setBusy(false); return () => { active = false; }; }
    setBusy(true);
    void supabase.from("training_centres").select("id,name,address,city,area,verified").order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) props.onNotice({ text: error.message, tone: "error" });
        if (data) setCentres(data.map((item) => ({ ...item, source: "database" as const, distance: null, tags: [], image: "photo-1522202176988-66273c2fd55f", courses: [], facilities: [], certificate: "", phone: "", whatsapp: "" })));
        setBusy(false);
      });
    return () => { active = false; };
  }, [props.role, props.onNotice, refreshKey]);

  useEffect(() => {
    let active = true;
    if (!selectedCentreId || !supabase) { setCourses([]); return () => { active = false; }; }
    void supabase.from("courses").select("id,title,fee,duration,timings,eligibility").eq("centre_id", selectedCentreId).order("created_at")
      .then(({ data, error }) => {
        if (!active) return;
        if (error) props.onNotice({ text: error.message, tone: "error" });
        if (data) setCourses(data as Course[]);
      });
    return () => { active = false; };
  }, [selectedCentreId, props.onNotice]);

  useEffect(() => {
    let active = true;
    if (!supabase || props.role !== "admin" || section === "centres") return () => { active = false; };
    const table = section === "enquiries" ? "enquiries" : "reviews";
    const columns = section === "enquiries" ? "id,centre_id,message,status,created_at" : "id,centre_id,rating,body,created_at";
    void supabase.from(table).select(columns).order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) { props.onNotice({ text: error.message, tone: "error" }); return; }
        if (section === "enquiries" && data) setEnquiries(data as Enquiry[]);
        if (section === "reviews" && data) setReviews(data as Review[]);
      });
    return () => { active = false; };
  }, [section, props.role, props.onNotice, refreshKey]);

  const addCentre = async (event: FormEvent) => {
    event.preventDefault();
    if (props.role !== "admin" || !supabase) return;
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) { props.onNotice({ text: authError?.message ?? "Sign in with an admin account.", tone: "error" }); return; }
    const { data, error } = await supabase.from("training_centres").insert({ name: name.trim(), address: address.trim(), city: address.split(",").slice(-2, -1)[0]?.trim() || "Tamil Nadu", area: address.split(",")[0]?.trim() || "Tamil Nadu", created_by: authData.user.id }).select("id,name,address,city,area,verified").single();
    if (error) { props.onNotice({ text: error.message, tone: "error" }); return; }
    if (data) setCentres((items) => [{ ...data, source: "database", distance: null, tags: [], image: "photo-1522202176988-66273c2fd55f", courses: [], facilities: [], certificate: "", phone: "", whatsapp: "" }, ...items]);
    window.dispatchEvent(new Event("skillflow:centres-updated"));
    setName(""); setAddress(""); props.onNotice({ text: "Centre added for review." });
  };

  const verify = async (centre: TrainingCentre) => {
    if (!supabase) return;
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) { props.onNotice({ text: authError?.message ?? "Sign in with an admin account.", tone: "error" }); return; }
    const { error } = await supabase.from("training_centres").update({ verified: !centre.verified, verified_at: centre.verified ? null : new Date().toISOString(), verified_by: centre.verified ? null : authData.user.id, updated_at: new Date().toISOString() }).eq("id", centre.id);
    if (error) { props.onNotice({ text: error.message, tone: "error" }); return; }
    setCentres((items) => items.map((item) => item.id === centre.id ? { ...item, verified: !item.verified } : item));
    window.dispatchEvent(new Event("skillflow:centres-updated"));
    props.onNotice({ text: centre.verified ? "Verification removed." : "Centre verified." });
  };

  const saveCentreDetails = async (centre: TrainingCentre) => {
    if (!supabase) return;
    const parts = editAddress.split(",").map((part) => part.trim());
    const { error } = await supabase.from("training_centres").update({
      name: editName.trim(), address: editAddress.trim(), area: parts[0] || centre.area,
      city: parts.length > 1 ? parts[parts.length - 2] : centre.city, updated_at: new Date().toISOString(),
    }).eq("id", centre.id);
    if (error) { props.onNotice({ text: error.message, tone: "error" }); return; }
    setCentres((items) => items.map((item) => item.id === centre.id ? { ...item, name: editName.trim(), address: editAddress.trim() } : item));
    setEditingCentre(null);
    window.dispatchEvent(new Event("skillflow:centres-updated"));
    props.onNotice({ text: "Centre details updated." });
  };

  const addCourse = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !selectedCentreId) return;
    const { data: categoryRow, error: categoryError } = await supabase.from("categories").select("id").eq("name", courseCategory).single();
    if (categoryError) { props.onNotice({ text: categoryError.message, tone: "error" }); return; }
    const { data, error } = await supabase.from("courses").insert({
      centre_id: selectedCentreId, category_id: categoryRow.id, title: courseTitle.trim(),
      fee: Number(courseFee), duration: courseDuration.trim(),
    }).select("id,title,fee,duration,timings,eligibility").single();
    if (error) { props.onNotice({ text: error.message, tone: "error" }); return; }
    setCourses((items) => [...items, data]);
    setCourseTitle(""); setCourseFee(""); setCourseDuration("");
    window.dispatchEvent(new Event("skillflow:centres-updated"));
    props.onNotice({ text: "Course added." });
  };

  const updateCourseFee = async (course: Course) => {
    if (!supabase) return;
    const fee = Number(feeEdits[course.id]);
    if (!Number.isInteger(fee) || fee < 0) { props.onNotice({ text: "Enter a valid non-negative course fee.", tone: "error" }); return; }
    const { error } = await supabase.from("courses").update({ fee }).eq("id", course.id);
    if (error) { props.onNotice({ text: error.message, tone: "error" }); return; }
    setCourses((items) => items.map((item) => item.id === course.id ? { ...item, fee } : item));
    setFeeEdits((items) => { const next = { ...items }; delete next[course.id]; return next; });
    window.dispatchEvent(new Event("skillflow:centres-updated"));
    props.onNotice({ text: "Course fee updated." });
  };

  const updateEnquiry = async (enquiry: Enquiry) => {
    if (!supabase) return;
    const status = enquiry.status === "open" ? "responded" : "closed";
    const { error } = await supabase.from("enquiries").update({ status }).eq("id", enquiry.id);
    if (error) { props.onNotice({ text: error.message, tone: "error" }); return; }
    setEnquiries((items) => items.map((item) => item.id === enquiry.id ? { ...item, status } : item));
  };

  const removeReview = async (review: Review) => {
    if (!supabase) return;
    const { error } = await supabase.from("reviews").delete().eq("id", review.id);
    if (error) { props.onNotice({ text: error.message, tone: "error" }); return; }
    setReviews((items) => items.filter((item) => item.id !== review.id));
    props.onNotice({ text: "Review removed." });
  };

  const removeCentre = async (centre: TrainingCentre) => {
    if (!supabase || !window.confirm(`Remove "${centre.name}" and its courses?`)) return;
    const { error } = await supabase.from("training_centres").delete().eq("id", centre.id);
    if (error) { props.onNotice({ text: error.message, tone: "error" }); return; }
    setCentres((items) => items.filter((item) => item.id !== centre.id));
    if (selectedCentreId === centre.id) { setSelectedCentreId(""); setCourses([]); }
    window.dispatchEvent(new Event("skillflow:centres-updated"));
    props.onNotice({ text: "Centre and its associated data were removed." });
  };

  if (props.role !== "admin") return <EmptyState title="Admin access required" description="This area is only available to accounts with an administrator role." actionLabel="Go to profile" onAction={() => props.onNotice({ text: "Contact your project administrator to request access." })} />;

  return <><p className="eyebrow">SkillFlow management</p><h1 className="page-title">Admin dashboard</h1><p className="mt-2 text-[13px] text-slate-500">Manage submitted listings and verify provider information before publication.</p>
    {!supabase && <div className="mt-5 rounded-xl bg-amber-50 p-4 text-[12px] text-amber-900">Connect Supabase to manage live listings. Sample listings cannot be verified or edited here.</div>}
    <div className="mt-6 flex flex-wrap gap-2">{([["centres", "Centres"], ["enquiries", "Enquiries"], ["reviews", "Reviews"]] as const).map(([key, label]) => <button key={key} onClick={() => setSection(key)} className={`rounded-lg px-4 py-2 text-[12px] font-bold ${section === key ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>{label}</button>)}<button onClick={() => setRefreshKey((key) => key + 1)} className="button-outline ml-auto">Refresh</button></div>
    {section === "centres" && <>
      <form onSubmit={(event) => void addCentre(event)} className="mt-4 grid gap-3 rounded-2xl border border-[#e7ebf2] bg-white p-5 shadow-card sm:grid-cols-[1fr_1.5fr_auto]"><label className="field-label">Centre name<input required maxLength={140} value={name} onChange={(event) => setName(event.target.value)} className="form-input" placeholder="Training centre name" /></label><label className="field-label">Address<input required maxLength={300} value={address} onChange={(event) => setAddress(event.target.value)} className="form-input" placeholder="Area, city, Tamil Nadu" /></label><button disabled={!supabase} className="button-primary self-end"><Plus size={16} />Add listing</button></form>
      <div className="mt-4 overflow-hidden rounded-2xl border border-[#e7ebf2] bg-white shadow-card">{busy ? <div className="flex justify-center p-8"><LoaderCircle className="animate-spin text-blue-600" /></div> : centres.length ? centres.map((centre) => <div key={centre.id} className="border-b border-slate-100 p-4 last:border-0"><div className="flex flex-wrap items-center justify-between gap-3"><div><b className="text-[13px]">{centre.name}</b><p className="mt-1 text-[11px] text-slate-500">{centre.address}</p><span className={`mt-2 inline-block rounded-full px-2 py-1 text-[9px] font-bold ${centre.verified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{centre.verified ? "Verified" : "Needs verification"}</span></div><div className="flex flex-wrap gap-2"><button onClick={() => { setSelectedCentreId(selectedCentreId === centre.id ? "" : centre.id); setCourseTitle(""); }} className="button-outline">{selectedCentreId === centre.id ? "Hide courses" : "Manage courses"}</button><button onClick={() => { setEditingCentre(editingCentre === centre.id ? null : centre.id); setEditName(centre.name); setEditAddress(centre.address); }} className="button-outline">{editingCentre === centre.id ? "Cancel edit" : "Edit details"}</button><button onClick={() => void verify(centre)} className={centre.verified ? "button-outline" : "button-primary"}><BadgeCheck size={15} />{centre.verified ? "Unverify" : "Verify"}</button><button onClick={() => void removeCentre(centre)} className="button-outline text-red-600">Remove</button></div></div>
        {editingCentre === centre.id && <form onSubmit={(event) => { event.preventDefault(); void saveCentreDetails(centre); }} className="mt-3 grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-2"><label className="field-label">Centre name<input required maxLength={140} value={editName} onChange={(event) => setEditName(event.target.value)} className="form-input" /></label><label className="field-label">Address<input required maxLength={300} value={editAddress} onChange={(event) => setEditAddress(event.target.value)} className="form-input" /></label><button className="button-primary sm:col-span-2">Save details</button></form>}
        {selectedCentreId === centre.id && <div className="mt-3 rounded-xl bg-slate-50 p-4"><h3 className="text-[13px] font-bold">Courses & fees</h3>{courses.map((course) => <div key={course.id} className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3"><div><b className="text-[12px]">{course.title}</b><p className="text-[10px] text-slate-500">{course.duration}</p></div><div className="flex items-center gap-2"><span className="text-[11px] text-slate-500">₹</span><input aria-label={`Fee for ${course.title}`} type="number" min="0" value={feeEdits[course.id] ?? String(course.fee)} onChange={(event) => setFeeEdits((items) => ({ ...items, [course.id]: event.target.value }))} className="form-input mt-0 w-24" /><button onClick={() => void updateCourseFee(course)} className="button-outline">Save fee</button></div></div>)}
          <form onSubmit={(event) => void addCourse(event)} className="mt-4 grid gap-3 rounded-lg border border-dashed border-slate-300 bg-white p-3 sm:grid-cols-2"><label className="field-label">Course name<input required maxLength={140} value={courseTitle} onChange={(event) => setCourseTitle(event.target.value)} className="form-input" /></label><label className="field-label">Category<select value={courseCategory} onChange={(event) => setCourseCategory(event.target.value)} className="form-input">{categories.map((item) => <option key={item.name}>{item.name}</option>)}</select></label><label className="field-label">Fee (₹)<input required type="number" min="0" value={courseFee} onChange={(event) => setCourseFee(event.target.value)} className="form-input" /></label><label className="field-label">Duration<input required maxLength={80} value={courseDuration} onChange={(event) => setCourseDuration(event.target.value)} className="form-input" placeholder="e.g. 8 weeks" /></label><button disabled={!supabase} className="button-primary sm:col-span-2"><Plus size={14} />Add course</button></form>
        </div>}
      </div>) : <div className="p-7 text-center text-[13px] text-slate-500">{supabase ? "No centres have been submitted yet." : "The live listing table will appear once Supabase is configured."}</div>}</div>
    </>}
    {section === "enquiries" && (enquiries.length ? <div className="mt-4 space-y-3">{enquiries.map((enquiry) => <article key={enquiry.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex justify-between gap-3"><p className="text-[12px] font-semibold">{centres.find((centre) => centre.id === enquiry.centre_id)?.name ?? "Training centre"}</p><span className="text-[10px] font-bold capitalize text-blue-700">{enquiry.status}</span></div><p className="mt-2 text-[12px] leading-5 text-slate-600">{enquiry.message}</p><p className="mt-2 text-[10px] text-slate-400">{new Date(enquiry.created_at).toLocaleString()}</p>{enquiry.status !== "closed" && <button onClick={() => void updateEnquiry(enquiry)} className="button-outline mt-3">{enquiry.status === "open" ? "Mark responded" : "Close enquiry"}</button>}</article>)}</div> : <EmptyState title="No enquiries yet" description={supabase ? "New user enquiries will appear here." : "Connect Supabase to view live enquiries."} actionLabel="Refresh" onAction={() => setRefreshKey((key) => key + 1)} />)}
    {section === "reviews" && (reviews.length ? <div className="mt-4 space-y-3">{reviews.map((review) => <article key={review.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"><div><p className="text-[12px] font-semibold">{centres.find((centre) => centre.id === review.centre_id)?.name ?? "Training centre"} · {review.rating}/5</p><p className="mt-2 text-[12px] leading-5 text-slate-600">{review.body || "No written feedback."}</p><p className="mt-2 text-[10px] text-slate-400">{new Date(review.created_at).toLocaleString()}</p></div><button onClick={() => void removeReview(review)} className="button-outline text-red-600">Remove</button></article>)}</div> : <EmptyState title="No reviews yet" description={supabase ? "User reviews will appear here for moderation." : "Connect Supabase to manage live reviews."} actionLabel="Refresh" onAction={() => setRefreshKey((key) => key + 1)} />)}
  </>;
}

function SectionHeading(props: { eyebrow: string; title: string; action: string; onAction: () => void }) {
  return <div className="flex items-end justify-between gap-3"><div><p className="eyebrow">{props.eyebrow}</p><h2 className="section-title">{props.title}</h2></div><button onClick={props.onAction} className="flex shrink-0 items-center gap-1.5 text-[12px] font-bold text-blue-700 hover:text-blue-800">{props.action}<ArrowRight size={15} /></button></div>;
}
function ValueCard({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className="flex gap-3 rounded-2xl border border-[#e8edf4] bg-white p-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">{icon}</span><div><h3 className="text-[12px] font-bold">{title}</h3><p className="mt-1 text-[11px] leading-5 text-slate-500">{text}</p></div></div>;
}
function EmptyState({ title, description, actionLabel, onAction }: { title: string; description: string; actionLabel: string; onAction: () => void }) {
  return <div className="empty-state"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-600"><Search size={22} /></span><h3 className="mt-4 font-display text-[18px] font-bold">{title}</h3><p className="mt-2 max-w-[360px] text-[13px] leading-6 text-slate-500">{description}</p><button className="button-outline mt-4" onClick={onAction}>{actionLabel}<ArrowRight size={15} /></button></div>;
}
function MobileNav({ tab, setTab, savedCount }: { tab: Tab; setTab: (tab: Tab) => void; savedCount: number }) {
  return <nav className="mobile-nav md:hidden" aria-label="Mobile navigation">{navItems.map(({ label, icon: Icon }) => <button key={label} onClick={() => setTab(label)} className={`mobile-nav-item ${tab === label ? "mobile-nav-active" : ""}`}><span className="relative"><Icon size={20} />{label === "Saved" && savedCount > 0 && <i className="mobile-count">{savedCount}</i>}</span><span>{label}</span></button>)}</nav>;
}
function Modal({ children, onClose, wide = false }: { children: ReactNode; onClose: () => void; wide?: boolean }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", closeOnEscape);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", closeOnEscape); document.body.style.overflow = ""; };
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div role="dialog" aria-modal="true" className={`modal-panel ${wide ? "modal-wide" : ""}`}>{children}</div></div>;
}

export default App;
