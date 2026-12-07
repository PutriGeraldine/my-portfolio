import { useEffect, useRef, useState } from "react";
import "../css/EducationSection.css";
import "../css/SecretPanel.css";
import { formatDateRange, isValidRange } from "../lib/formatDate";
import { loadExtraList, loadMergedList, saveExtraList } from "../lib/extraStore";

const EDUCATION = [
  {
    id: "itdel",
    title: "Institut Teknologi Del",
    date: "Sep 2023 — Sep 2026",
    score: "IPK 3.39 / 4.00",
    location: "Laguboti, Toba, North Sumatra",
    degree: "Diploma III in Information Technology",
    highlights: [
      { icon: "📸", text: "Information Technology Student Association in Del Institute of Technology - Documentation Division Member (Dec 2025 - Aug 2026)"},
      { icon: "📸", text: "Information Technology Student Association in Del Institute of Technology - Documentation Division Member (Sep 2024 - Dec 2025)"},
      { icon: "⛑️", text: "Committee for the Cadre Program of the Information Technology Student Association in Del Institute of Technology - Division of First Aid and Emergency Response (Oct 2024)"},
      { icon: "⛑️", text: "Committee for the Cadre Program of the Information Technology Student Association in Del Institute of Technology - Division of First Aid and Emergency Response (Oct 2025)"},
    ],
    logo: "/assets/image/LogoITDel.jpg",
    chips: ["Diploma (D3)", "Graduate"]
  },
  {
    id: "sma",
    title: "SMA Negeri 3 Tarutung",
    date: "Jul 2020 — Apr 2023",
    score: null,
    location: "Tarutung, North Tapanuli, North Sumatra",
    degree: "Science Major",
    highlights: [{ icon: "🔬", text: "Focus: Natural Sciences" }],
    logo: "/assets/image/10.jpg",
    chips: ["High School", "Science Major"]
  }
];

const EducationCard = ({ item, index }) => {
  return (
    <article
      className="education-card reveal"
      tabIndex={0}
      aria-labelledby={`${item.id}-title`}
      style={{ animationDelay: `${index * 120}ms` }}
    >
      <div className="card-left">
        <div className="timeline-marker" aria-hidden>
          <span className="marker-dot" />
        </div>

        <div className="school-logo" aria-hidden>
          {item.logo ? <img src={item.logo} alt={`Logo ${item.title}`} /> : <span className="logo-fallback">🎓</span>}
        </div>

        <div className="meta">
          <div className="edu-date">{item.date}</div>
          {item.score && <div className="edu-score">{item.score}</div>}
        </div>
      </div>

      <div className="card-right">
        <h3 id={`${item.id}-title`} className="edu-school">{item.title}</h3>
        <p className="edu-location">{item.location}</p>
        <p className="edu-degree">{item.degree}</p>

        <ul className="education-highlights">
          {(item.highlights || []).map((h, i) => (
            <li key={i} className="highlight-item">
              <span className="highlight-badge" aria-hidden>{h.icon}</span>
              <span className="highlight-text">{h.text}</span>
            </li>
          ))}
        </ul>

        <div className="card-footer">
          {(item.chips || []).map((c, idx) => (
            <span key={idx} className={`chip ${idx === 1 ? "outline" : ""}`}>{c}</span>
          ))}
        </div>
      </div>
    </article>
  );
};

const EMPTY_EDU_FORM = {
  title: "",
  location: "",
  degree: "",
  startDate: "",
  endDate: "",
  score: "",
  highlights: "",
  chips: "",
};

const readFileAsBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const EducationSection = () => {
  const [extraItems, setExtraItems] = useState([]);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_EDU_FORM);
  const [logoFile, setLogoFile] = useState(null);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const clickCountRef = useRef(0);
  const clickTimerRef = useRef(null);
  const logoInputRef = useRef(null);
  const items = [...EDUCATION, ...extraItems];

  useEffect(() => {
    let active = true;
    loadMergedList("/data/extra-education.json", "education").then((list) => {
      if (active) setExtraItems(list);
    });
    return () => {
      active = false;
      clearTimeout(clickTimerRef.current);
    };
  }, []);

  const openAdder = () => {
    clickCountRef.current += 1;
    clearTimeout(clickTimerRef.current);
    if (clickCountRef.current >= 5) {
      clickCountRef.current = 0;
      setAddOpen(true);
      setStatus("");
      return;
    }
    clickTimerRef.current = setTimeout(() => {
      clickCountRef.current = 0;
    }, 1500);
  };

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleAdd = async (event) => {
    event.preventDefault();
    if (!form.title.trim() || !form.degree.trim() || !form.startDate || !form.endDate) {
      setStatus("Nama sekolah, program, dan tanggal wajib diisi.");
      return;
    }
    if (!isValidRange(form.startDate, form.endDate)) {
      setStatus("Tanggal selesai tidak boleh sebelum tanggal mulai.");
      return;
    }
    if (logoFile && logoFile.size > 3 * 1024 * 1024) {
      setStatus("Ukuran logo maksimal 3 MB.");
      return;
    }

    const date = formatDateRange(form.startDate, form.endDate);
    const highlights = form.highlights.split("\n").map((item) => item.trim()).filter(Boolean);
    const chips = form.chips.split(",").map((item) => item.trim()).filter(Boolean);
    setSaving(true);
    setStatus("");

    try {
      const imageBase64 = logoFile ? await readFileAsBase64(logoFile) : "";
      const payload = {
        title: form.title.trim(),
        location: form.location.trim(),
        degree: form.degree.trim(),
        date,
        score: form.score.trim(),
        highlights,
        chips,
        imageBase64,
        imageType: logoFile?.type || "",
      };
      let saved = null;
      try {
        const res = await fetch("/api/education", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) saved = (await res.json()).item;
      } catch {
        saved = null;
      }

      if (saved) {
        setExtraItems((current) => [...current, saved]);
        setStatus("Pendidikan tersimpan di proyek ini. Pengunjung melihatnya setelah situs dipublikasikan ulang.");
      } else {
        const localItem = {
          id: `edu-local-${Date.now()}`,
          ...payload,
          highlights: highlights.map((text) => ({ icon: "🎓", text })),
          logo: logoFile ? `data:${logoFile.type};base64,${imageBase64}` : "",
          localOnly: true,
        };
        const stored = await loadExtraList("education");
        await saveExtraList("education", [...stored, localItem]);
        setExtraItems((current) => [...current, localItem]);
        setStatus("Pendidikan tersimpan di browser ini. Pengunjung lain belum melihatnya.");
      }
      setForm(EMPTY_EDU_FORM);
      setLogoFile(null);
      if (logoInputRef.current) logoInputRef.current.value = "";
    } catch (error) {
      console.error("Education save error:", error);
      setStatus("Pendidikan gagal disimpan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const removeItem = async (item) => {
    if (item.localOnly) {
      const stored = await loadExtraList("education");
      await saveExtraList("education", stored.filter((entry) => entry.id !== item.id));
    } else {
      try {
        await fetch("/api/education/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id }),
        });
      } catch {
        setStatus("Item ini tidak bisa dihapus dari situs yang sudah dipublikasikan.");
        return;
      }
    }
    setExtraItems((current) => current.filter((entry) => entry.id !== item.id));
  };

  return (
    <section id="education" className="section education-section" aria-labelledby="education-title">
      <div className="education-container">
        <h2 id="education-title" className="section-title">
          <button type="button" className="secret-title-btn" onClick={openAdder}>
            Education
          </button>
        </h2>

        <div className="education-grid">
          <div className="timeline-line" aria-hidden />
          {items.map((item, i) => (
            <EducationCard item={item} index={i} key={item.id} />
          ))}
        </div>
      </div>

      {addOpen && (
        <div className="secret-overlay" onClick={() => setAddOpen(false)}>
          <form className="secret-form" onClick={(event) => event.stopPropagation()} onSubmit={handleAdd}>
            <div className="secret-head">
              <h3>Tambah pendidikan</h3>
              <button type="button" className="secret-close" aria-label="Tutup" onClick={() => setAddOpen(false)}>×</button>
            </div>
            <p className="secret-note">Panel ini terbuka setelah judul Education diklik lima kali.</p>
            <label>Nama sekolah<input name="title" value={form.title} onChange={updateField} required /></label>
            <label>Lokasi<input name="location" value={form.location} onChange={updateField} /></label>
            <label>Program<input name="degree" value={form.degree} onChange={updateField} required /></label>
            <div className="date-row">
              <label>Tanggal mulai<input type="date" name="startDate" value={form.startDate} onChange={updateField} required /></label>
              <label>Tanggal selesai<input type="date" name="endDate" value={form.endDate} onChange={updateField} required /></label>
            </div>
            <label>IPK<input name="score" value={form.score} onChange={updateField} placeholder="IPK 3.39 / 4.00" /></label>
            <label>Kegiatan<textarea name="highlights" value={form.highlights} onChange={updateField} rows={3} placeholder="Satu kegiatan tiap baris" /></label>
            <label>Label<input name="chips" value={form.chips} onChange={updateField} placeholder="Diploma (D3), Graduate" /></label>
            <label>Logo<input ref={logoInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => setLogoFile(event.target.files?.[0] || null)} /></label>
            {status && <p className="secret-status">{status}</p>}
            <button type="submit" className="secret-save" disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</button>
            {extraItems.length > 0 && (
              <ul className="secret-list">
                {extraItems.map((item) => (
                  <li key={item.id}>
                    <span>{item.title}</span>
                    <button type="button" onClick={() => removeItem(item)}>Hapus</button>
                  </li>
                ))}
              </ul>
            )}
          </form>
        </div>
      )}
    </section>
  );
};

export default EducationSection;
