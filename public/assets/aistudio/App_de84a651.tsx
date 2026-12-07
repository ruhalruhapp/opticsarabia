import React, { useMemo, useState } from "react";
import {
  ArrowRight, MapPin, Search, Store, ShieldCheck, Glasses, Map,
  Package, Menu, X, UserRound, ChevronDown, Star, Building2,
  Truck, Heart, SlidersHorizontal
} from "lucide-react";
import "./App.css";

type DirectoryItem = {
  name: string;
  area: string;
  type: "Optical shop" | "Wholesaler";
  description: string;
  image: string;
  tag: string;
};

const directory: DirectoryItem[] = [
  {
    name: "Vista Optical",
    area: "Abdoun, Amman",
    type: "Optical shop",
    description: "Designer frames, prescription lenses and eye-care services.",
    image: "https://images.unsplash.com/photo-1574258495973-f010dfbb5371?auto=format&fit=crop&w=900&q=85",
    tag: "Featured shop",
  },
  {
    name: "Luma Eyewear",
    area: "Sweifieh, Amman",
    type: "Optical shop",
    description: "Everyday eyewear, sunglasses and contact lenses.",
    image: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85",
    tag: "Popular",
  },
  {
    name: "Jordan Vision Supply",
    area: "Al Bayader, Amman",
    type: "Wholesaler",
    description: "Wholesale frames and optical accessories for retailers.",
    image: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&q=85",
    tag: "B2B supplier",
  },
];

const categories = [
  { icon: Glasses, title: "Optical frames", detail: "Everyday, designer & premium" },
  { icon: Heart, title: "Sunglasses", detail: "Styles for every occasion" },
  { icon: ShieldCheck, title: "Lenses & contacts", detail: "Explore optical solutions" },
  { icon: Package, title: "Wholesale supplies", detail: "Connect with distributors" },
];

function App() {
  const [query, setQuery] = useState("");
  const [activeType, setActiveType] = useState<"All" | "Optical shop" | "Wholesaler">("All");
  const [mobileOpen, setMobileOpen] = useState(false);

  const filtered = useMemo(() => directory.filter((item) => {
    const matchesType = activeType === "All" || item.type === activeType;
    const haystack = `${item.name} ${item.area} ${item.type} ${item.description}`.toLowerCase();
    return matchesType && haystack.includes(query.toLowerCase());
  }), [query, activeType]);

  const closeMenu = () => setMobileOpen(false);

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="OptiJordan home" onClick={closeMenu}>
          <span className="brand-mark"><Glasses size={28} strokeWidth={2.2} /></span>
          <span><strong>Opti<span>Jordan</span></strong><small>See More. Find More.</small></span>
        </a>

        <button className="mobile-toggle" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle navigation">
          {mobileOpen ? <X /> : <Menu />}
        </button>

        <nav className={mobileOpen ? "nav-links open" : "nav-links"}>
          <a href="#shops" onClick={closeMenu}>Find shops</a>
          <a href="#wholesalers" onClick={closeMenu}>Wholesalers</a>
          <a href="#brands" onClick={closeMenu}>Brands</a>
          <a href="#about" onClick={closeMenu}>About</a>
          <button className="location-pill"><MapPin size={16} /> Jordan <ChevronDown size={14} /></button>
          <a className="login-link" href="#join" onClick={closeMenu}><UserRound size={16} /> Login / Sign up</a>
        </nav>
      </header>

      <section className="hero" id="top">
        <div className="hero-photo" />
        <div className="hero-wash" />
        <div className="hero-content">
          <div className="eyebrow"><span /> JORDAN'S EYEWEAR DIRECTORY</div>
          <h1>All Jordanian optics shops &amp; wholesalers <em>in one place.</em></h1>
          <h2>Find. Compare. Connect.</h2>
          <p>Discover optical stores, trusted suppliers, eyewear brands and products across Jordan — all in one place.</p>
          <form className="hero-search" onSubmit={(e) => { e.preventDefault(); document.getElementById("shops")?.scrollIntoView({ behavior: "smooth" }); }}>
            <Search size={20} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search shops, brands or products..." aria-label="Search shops, brands or products" />
            <button type="submit">Search <ArrowRight size={16} /></button>
          </form>
          <div className="hero-note"><ShieldCheck size={16} /> A smarter way to explore Jordan's optical industry</div>
        </div>
        <div className="hero-float-card">
          <span className="float-icon"><MapPin size={19} /></span>
          <div><strong>Across Jordan</strong><small>Discover optical businesses near you</small></div>
        </div>
      </section>

      <section className="trust-strip" aria-label="Platform benefits">
        <div><Store /><strong>One national directory</strong><span>Shops and wholesalers together</span></div>
        <div><ShieldCheck /><strong>Trusted listings</strong><span>Business details in one place</span></div>
        <div><SlidersHorizontal /><strong>Compare with ease</strong><span>Explore brands and services</span></div>
        <div><MapPin /><strong>Find nearby</strong><span>Browse by city and area</span></div>
      </section>

      <section className="section intro-grid" id="about">
        <div className="section-copy">
          <span className="eyebrow">A CLEARER WAY TO CONNECT</span>
          <h2>Everything eyewear.<br /><em>All across Jordan.</em></h2>
          <p>Whether you're looking for your next pair of glasses, sourcing products for your store, or growing your optical business, OptiJordan brings the industry closer together.</p>
          <a className="text-link" href="#shops">Explore the directory <ArrowRight size={17} /></a>
        </div>
        <div className="category-grid">
          {categories.map(({ icon: Icon, title, detail }) => (
            <article className="category-card" key={title}>
              <span className="category-icon"><Icon size={23} /></span>
              <h3>{title}</h3><p>{detail}</p>
              <ArrowRight className="category-arrow" size={18} />
            </article>
          ))}
        </div>
      </section>

      <section className="directory-section" id="shops">
        <div className="section-heading">
          <div><span className="eyebrow">DISCOVER THE DIRECTORY</span><h2>Find your optical connection.</h2><p>Explore a growing directory of optical businesses across Jordan.</p></div>
          <a className="outline-button" href="#join">List your business <ArrowRight size={16} /></a>
        </div>
        <div className="directory-toolbar">
          <div className="filter-tabs" role="group" aria-label="Filter directory">
            {(["All", "Optical shop", "Wholesaler"] as const).map((type) => (
              <button key={type} className={activeType === type ? "active" : ""} onClick={() => setActiveType(type)}>{type === "All" ? "All businesses" : type === "Optical shop" ? "Optical shops" : "Wholesalers"}</button>
            ))}
          </div>
          <span className="result-count">{filtered.length} sample listings</span>
        </div>
        <div className="listing-grid">
          {filtered.map((item) => (
            <article className="listing-card" key={item.name}>
              <div className="listing-image" style={{ backgroundImage: `url("${item.image}")` }}>
                <span className="listing-tag">{item.tag}</span>
                <button className="save-button" aria-label={`Save ${item.name}`}><Heart size={17} /></button>
              </div>
              <div className="listing-body">
                <div className="listing-meta"><span>{item.type}</span><span className="rating"><Star size={13} fill="currentColor" /> New</span></div>
                <h3>{item.name}</h3>
                <p className="listing-location"><MapPin size={14} /> {item.area}</p>
                <p>{item.description}</p>
                <a href="#join">View profile <ArrowRight size={15} /></a>
              </div>
            </article>
          ))}
          {filtered.length === 0 && <div className="empty-state">No sample listings match that search. Try another keyword.</div>}
        </div>
        <p className="demo-disclaimer">Preview content only — sample business names and listings are illustrative, not verified directory entries.</p>
      </section>

      <section className="map-section">
        <div className="map-art" aria-hidden="true">
          <div className="map-shape"><span className="pin pin-one">•</span><span className="pin pin-two">•</span><span className="pin pin-three">•</span><span className="pin pin-four">•</span><span className="map-label">AMMAN</span></div>
        </div>
        <div className="map-copy"><span className="eyebrow">FROM AMMAN TO AQABA</span><h2>Jordan's optical network, <em>at a glance.</em></h2><p>Explore businesses by city and neighbourhood. Find the right optical shop or supplier wherever you are.</p><a className="primary-button" href="#shops">Explore the directory <ArrowRight size={16} /></a></div>
      </section>

      <section className="brands-section" id="brands">
        <div><span className="eyebrow">BRANDS & CATEGORIES</span><h2>Explore the world of eyewear.</h2></div>
        <div className="brand-chips"><span>Ray-Ban</span><span>PRADA</span><span>OAKLEY</span><span>ZEISS</span><span>Transitions</span><span>ACUVUE</span></div>
        <small>Brand names are shown as examples; availability and business relationships are not implied.</small>
      </section>

      <section className="join-banner" id="join">
        <div className="join-symbol"><Glasses size={48} /></div>
        <div><span className="eyebrow">BE PART OF THE NETWORK</span><h2>See better. Connect further.</h2><p>Are you an optical shop, wholesaler or eyewear supplier in Jordan?</p></div>
        <a className="join-button" href="mailto:hello@optijordan.example">Join OptiJordan <ArrowRight size={17} /></a>
      </section>

      <footer className="footer">
        <a className="brand footer-brand" href="#top"><span className="brand-mark"><Glasses size={25} /></span><span><strong>Opti<span>Jordan</span></strong><small>See More. Find More.</small></span></a>
        <p>Connecting Jordan's eyewear community.</p>
        <span>© {new Date().getFullYear()} OptiJordan · Concept mockup</span>
      </footer>
    </main>
  );
}

export default App;
