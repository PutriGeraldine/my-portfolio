import { useEffect, useRef, useState } from "react";
import "../css/CertificateSection.css";
import "../css/SecretPanel.css";
import { formatDateRange, isValidRange } from "../lib/formatDate";
import { loadExtraList, loadMergedList, saveExtraList } from "../lib/extraStore";

const CERTIFICATES = [
  {
    id: "myskill-uiux",
    title: "UI/UX Design Fundamentals",
    issuer: "MySkill",
    date: "January 2025",
    type: "Short Course",
    description: "A short course focused on understanding core UI/UX principles, user research methods, and interface design fundamentals using industry-standard tools",
    skills: ["UX Research", "UI Design Fundamentals", "User Flow", "Wireframing", "Prototyping", "Figma"],
    logo: "/assets/image/myskill.png",
    file: "public/sertificate/Putri Geraldine Alexsandra Sihombingc E-Sertifikat SC UIUX MySkill Januari 2025.pdf",
    badge: "UI/UX Design"
  },
    {
    id: "myskill-wordpress",
    title: "Wordpress Introduction",
    issuer: "MySkill",
    date: " February 2025",
    type: "Short Course",
    description: "Completed a short class in Software Engineering focused on WordPress introduction, covering essential web development basics and content management using the WordPress platform.",
    skills: ["WordPress Basics", "Website Structure & Pages", "Content Management (Posts, Media, Themes)", "Basic Publishing & Editing", "Introduction to Plugins", "Basic Web Design Concepts"],
    logo: "/assets/image/myskill.png",
    file: "public/sertificate/Putri Geraldine Alexsandra Sihombing E-Sertifikat SC Wordpress Introduction Februari 2025 MySkill.pdf",
    badge: "WordPress Beginner"
  },
  {
    id: "apple-foundation",
    title: "Apple Foundation Program",
    issuer: "Infinite Learning",
    date: "June 2025 - July 2025",
    type: "Apple Developer Training",
    description: "Apple Foundation Program is an intensive and collaborative learning experience focused on mobile application development using Apple technologies. Participants learn design thinking, UI/UX design, and Swift programming fundamentals by building real iOS application prototypes. Throughout the program, students are trained to identify real-world problems, conduct user research, design intuitive interfaces, and present their final innovative solutions professionally",
    skills: ["SwiftUI", "iOS App Development", "UX Research", "Team Collaboration", "UI/UX Design", "Problem Solving", "Pitching" ],
    logo: "/assets/image/apple.png",
    file: "public/sertificate/applefoundation.pdf",
    badge: "iOS Development"
  },
    {
    id: "postman-api",
    title: "Postman API Fundamentals Student Expert",
    issuer: "Postman",
    date: "September 2025",
    type: "Professional Skills",
    description: "Completed the Postman API Fundamentals Student Expert program, demonstrating understanding of API basics, HTTP requests, JSON, API testing, and collaboration using Postman",
    skills: ["API Fundamentals", "HTTP Requests (GET, POST, PUT, DELETE)", "JSON Structure & Parameters", "API Testing & Documentation", "Prototyping", "Postman Workspace Collaboration", "Basic Automation & Assertions"],
    logo: "/assets/image/Postman.png",
    file: "public/sertificate/Sertificate.pdf",
    badge: "Postman Student Expert Badge"
  },
//   {
//     id: "cert-3",
//     title: "Your Next Certificate",
//     issuer: "Institution Name",
//     date: "Year",
//     type: "Certification Type",
//     description: "Brief description of the certificate and what you learned",
//     skills: ["Skill 1", "Skill 2", "Skill 3"],
//     logo: "/assets/image/cert-logo.png",
//     credentialUrl: "",
//     badge: "Category"
//   }
];

const CertificateCard = ({ item, index }) => {
  return (
    <article
      className="certificate-card reveal"
      tabIndex={0}
      aria-labelledby={`${item.id}-title`}
      style={{ animationDelay: `${index * 120}ms` }}
    >
      <div className="card-left">
        <div className="timeline-marker" aria-hidden="true">
          <span className="marker-dot" />
        </div>

        <div className="cert-logo" aria-hidden="true">
          {item.logo ? (
            <img src={item.logo} alt={`Logo ${item.issuer}`} />
          ) : (
            <div className="cert-logo-placeholder">
              <span>🎓</span>
            </div>
          )}
        </div>

        <div className="meta">
          <div className="cert-date">{item.date}</div>
          <div className="cert-badge">{item.badge}</div>
        </div>
      </div>

      <div className="card-right">
        <div className="cert-header">
          <h3 id={`${item.id}-title`} className="cert-title">{item.title}</h3>
          <span className="cert-type">{item.type}</span>
        </div>
        
        <p className="cert-issuer">{item.issuer}</p>
        <p className="cert-description">{item.description}</p>

        <div className="cert-skills">
          {(item.skills || []).map((skill, i) => (
            <span key={i} className="skill-tag">{skill}</span>
          ))}
        </div>

        {item.file && (
          <a
            href={item.file}
            target="_blank"
            rel="noopener noreferrer"
            className="file-download-btn"
          >
            View Certificate
          </a>
        )}
      </div>
    </article>
  );
};

const EMPTY_CERT_FORM = {
  title: "",
  issuer: "",
  startDate: "",
  endDate: "",
  type: "",
  description: "",
  skills: "",
  badge: "",
};

const readFileAsBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const CertificateSection = () => {
  const [extraItems, setExtraItems] = useState([]);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_CERT_FORM);
  const [logoFile, setLogoFile] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const clickCountRef = useRef(0);
  const clickTimerRef = useRef(null);
  const logoInputRef = useRef(null);
  const pdfInputRef = useRef(null);
  const items = [...CERTIFICATES, ...extraItems];

  useEffect(() => {
    let active = true;
    loadMergedList("/data/extra-certificates.json", "certificates").then((list) => {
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
    if (!form.title.trim() || !form.issuer.trim() || !form.description.trim() || !form.startDate) {
      setStatus("Judul, penyelenggara, penjelasan, dan tanggal mulai wajib diisi.");
      return;
    }
    if (form.endDate && !isValidRange(form.startDate, form.endDate)) {
      setStatus("Tanggal selesai tidak boleh sebelum tanggal mulai.");
      return;
    }
    if (pdfFile && (pdfFile.type !== "application/pdf" || pdfFile.size > 8 * 1024 * 1024)) {
      setStatus("Sertifikat harus PDF dan maksimal 8 MB.");
      return;
    }

    const date = formatDateRange(form.startDate, form.endDate);
    const skills = form.skills.split(",").map((item) => item.trim()).filter(Boolean);
    setSaving(true);
    setStatus("");

    try {
      const imageBase64 = logoFile ? await readFileAsBase64(logoFile) : "";
      const fileBase64 = pdfFile ? await readFileAsBase64(pdfFile) : "";
      const payload = {
        title: form.title.trim(),
        issuer: form.issuer.trim(),
        date,
        type: form.type.trim(),
        description: form.description.trim(),
        skills,
        badge: form.badge.trim(),
        imageBase64,
        imageType: logoFile?.type || "",
        fileBase64,
      };
      let saved = null;
      try {
        const res = await fetch("/api/certificates", {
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
        setStatus("Sertifikat tersimpan di proyek ini. Pengunjung melihatnya setelah situs dipublikasikan ulang.");
      } else {
        const localItem = {
          id: `cert-local-${Date.now()}`,
          title: payload.title,
          issuer: payload.issuer,
          date,
          type: payload.type,
          description: payload.description,
          skills,
          badge: payload.badge,
          logo: logoFile ? `data:${logoFile.type};base64,${imageBase64}` : "",
          file: pdfFile ? `data:application/pdf;base64,${fileBase64}` : "",
          localOnly: true,
        };
        const stored = await loadExtraList("certificates");
        await saveExtraList("certificates", [...stored, localItem]);
        setExtraItems((current) => [...current, localItem]);
        setStatus("Sertifikat tersimpan di browser ini. Pengunjung lain belum melihatnya.");
      }
      setForm(EMPTY_CERT_FORM);
      setLogoFile(null);
      setPdfFile(null);
      if (logoInputRef.current) logoInputRef.current.value = "";
      if (pdfInputRef.current) pdfInputRef.current.value = "";
    } catch (error) {
      console.error("Certificate save error:", error);
      setStatus("Sertifikat gagal disimpan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const removeItem = async (item) => {
    if (item.localOnly) {
      const stored = await loadExtraList("certificates");
      await saveExtraList("certificates", stored.filter((entry) => entry.id !== item.id));
    } else {
      try {
        await fetch("/api/certificates/delete", {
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
    <section id="certificates" className="section certificate-section" aria-labelledby="certificate-title">
      <div className="certificate-container">
        <h2 id="certificate-title" className="section-title">
          <button type="button" className="secret-title-btn" onClick={openAdder}>
            Certificates & Training
          </button>
        </h2>

        <div className="certificate-grid">
          <div className="timeline-line" aria-hidden="true" />
          {items.map((item, i) => (
            <CertificateCard item={item} index={i} key={item.id} />
          ))}
        </div>
      </div>

      {addOpen && (
        <div className="secret-overlay" onClick={() => setAddOpen(false)}>
          <form className="secret-form" onClick={(event) => event.stopPropagation()} onSubmit={handleAdd}>
            <div className="secret-head">
              <h3>Tambah sertifikat</h3>
              <button type="button" className="secret-close" aria-label="Tutup" onClick={() => setAddOpen(false)}>×</button>
            </div>
            <p className="secret-note">Panel ini terbuka setelah judul Certificates & Training diklik lima kali.</p>
            <label>Judul<input name="title" value={form.title} onChange={updateField} required /></label>
            <label>Penyelenggara<input name="issuer" value={form.issuer} onChange={updateField} required /></label>
            <div className="date-row">
              <label>Tanggal mulai<input type="date" name="startDate" value={form.startDate} onChange={updateField} required /></label>
              <label>Tanggal selesai<input type="date" name="endDate" value={form.endDate} onChange={updateField} /></label>
            </div>
            <label>Jenis<input name="type" value={form.type} onChange={updateField} placeholder="Short Course" /></label>
            <label>Lencana<input name="badge" value={form.badge} onChange={updateField} /></label>
            <label>Penjelasan<textarea name="description" value={form.description} onChange={updateField} rows={3} required /></label>
            <label>Keahlian<input name="skills" value={form.skills} onChange={updateField} placeholder="Figma, Wireframing" /></label>
            <label>Logo<input ref={logoInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => setLogoFile(event.target.files?.[0] || null)} /></label>
            <label>File PDF<input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" onChange={(event) => setPdfFile(event.target.files?.[0] || null)} /></label>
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

export default CertificateSection;