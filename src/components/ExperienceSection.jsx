import { useEffect, useRef, useState } from "react";
import "../css/ExperienceSection.css";
import { baseProjects } from "../data/projects";
import { loadStoredProjects, saveStoredProjects } from "../lib/projectStore";
import { formatDateRange, isValidRange } from "../lib/formatDate";

const EMPTY_FORM = {
  title: "",
  startDate: "",
  endDate: "",
  company: "",
  description: "",
  highlights: "",
  tech: "",
  githubUrl: "",
};

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

const readFileAsBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.split(",")[1] || "");
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const ExperienceSection = () => {
  const [modalImage, setModalImage] = useState(null);
  const [detail, setDetail] = useState(null);
  const [extraProjects, setExtraProjects] = useState([]);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const clickCountRef = useRef(0);
  const clickTimerRef = useRef(null);
  const imageInputRef = useRef(null);

  const projects = [...baseProjects, ...extraProjects];

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/data/extra-projects.json").then((res) => (res.ok ? res.json() : [])).catch(() => []),
      loadStoredProjects().catch(() => []),
    ]).then(([fileProjects, localProjects]) => {
      if (!active) return;
      const fromFile = Array.isArray(fileProjects) ? fileProjects : [];
      const ids = new Set(fromFile.map((project) => project.id));
      const localOnly = localProjects.filter((project) => project?.id && !ids.has(project.id));
      setExtraProjects([...fromFile, ...localOnly]);
    });

    return () => {
      active = false;
      clearTimeout(clickTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      if (modalImage) setModalImage(null);
      else if (detail) setDetail(null);
      else if (addOpen) setAddOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalImage, detail, addOpen]);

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

  const handleAddProject = async (event) => {
    event.preventDefault();
    const title = form.title.trim();
    const date = formatDateRange(form.startDate, form.endDate);
    const company = form.company.trim();
    const description = form.description.trim();
    if (!title || !form.startDate || !form.endDate || !company || !description) {
      setStatus("Judul, tanggal, peran, dan penjelasan wajib diisi.");
      return;
    }
    if (!isValidRange(form.startDate, form.endDate)) {
      setStatus("Tanggal selesai tidak boleh sebelum tanggal mulai.");
      return;
    }
    if (form.githubUrl.trim() && !/^https:\/\/.+/i.test(form.githubUrl.trim())) {
      setStatus("Link GitHub harus diawali https://");
      return;
    }
    if (imageFile && imageFile.size > MAX_IMAGE_BYTES) {
      setStatus("Ukuran gambar maksimal 3 MB.");
      return;
    }

    const highlights = form.highlights.split("\n").map((item) => item.trim()).filter(Boolean);
    const tech = form.tech.split(",").map((item) => item.trim()).filter(Boolean);
    setSaving(true);
    setStatus("");

    try {
      let imageBase64 = "";
      if (imageFile) imageBase64 = await readFileAsBase64(imageFile);
      const payload = {
        title,
        date,
        company,
        description,
        highlights,
        tech,
        githubUrl: form.githubUrl.trim(),
        imageBase64,
        imageType: imageFile?.type || "",
      };

      let savedProject = null;
      try {
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          savedProject = data.project;
        }
      } catch {
        savedProject = null;
      }

      if (savedProject) {
        setExtraProjects((current) => [...current, savedProject]);
        setStatus("Proyek tersimpan di proyek ini. Pengunjung melihatnya setelah situs dipublikasikan ulang.");
      } else {
        const localProject = {
          id: `local-${Date.now()}`,
          title,
          date,
          company,
          description,
          highlights,
          tech,
          githubUrl: form.githubUrl.trim(),
          image: imageFile ? `data:${imageFile.type};base64,${imageBase64}` : "",
          localOnly: true,
        };
        const stored = await loadStoredProjects();
        const next = [...stored, localProject];
        await saveStoredProjects(next);
        setExtraProjects((current) => [...current, localProject]);
        setStatus("Proyek tersimpan di browser ini. Pengunjung lain belum melihatnya.");
      }

      setForm(EMPTY_FORM);
      setImageFile(null);
      if (imageInputRef.current) imageInputRef.current.value = "";
    } catch (error) {
      console.error("Project save error:", error);
      setStatus("Proyek gagal disimpan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const removeExtraProject = async (project) => {
    if (project.localOnly) {
      const stored = await loadStoredProjects();
      await saveStoredProjects(stored.filter((item) => item.id !== project.id));
    } else {
      try {
        await fetch("/api/projects/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: project.id }),
        });
      } catch {
        setStatus("Proyek ini tidak bisa dihapus dari situs yang sudah dipublikasikan.");
        return;
      }
    }
    setExtraProjects((current) => current.filter((item) => item.id !== project.id));
  };

  return (
    <section id="experience" className="experience-section">
      <div className="experience-container">
        <h2 className="section-title">
          <button type="button" className="section-title-btn" onClick={openAdder}>
            Work Experience & Project
          </button>
        </h2>

        <div className="projects-wrapper">
          <div className="category-header">
            <h3 className="category-title">Academic & Personal Projects</h3>
            <div className="category-line" />
          </div>

          <div className="projects-grid">
            {projects.map((project) => (
              <article key={project.id} className="project-card">
                <div className="project-image-wrapper">
                  {project.image ? (
                    <img
                      src={project.image}
                      alt={`${project.title} screenshot`}
                      className="project-image full-visible"
                      onClick={() => setModalImage(project.image)}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="project-image-fallback">Tanpa gambar</div>
                  )}
                </div>

                <div className="card-accent" />
                <div className="project-meta">
                  <span className="project-date">{project.date}</span>
                </div>

                <h3 className="project-title">{project.title}</h3>
                <p className="project-company">{project.company}</p>

                <button type="button" className="detail-btn" onClick={() => setDetail(project)}>
                  Lihat Detail
                </button>
              </article>
            ))}
          </div>
        </div>
      </div>

      {detail && (
        <div className="detail-overlay" role="dialog" aria-modal="true" aria-label={detail.title} onClick={() => setDetail(null)}>
          <article className="detail-panel" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="detail-close" aria-label="Tutup" onClick={() => setDetail(null)}>
              ×
            </button>
            {detail.image && (
              <img src={detail.image} alt="" className="detail-image" />
            )}
            <p className="detail-date">{detail.date}</p>
            <h3>{detail.title}</h3>
            <p className="detail-company">{detail.company}</p>
            <p className="detail-description">{detail.description}</p>
            {detail.highlights?.length > 0 && (
              <ul className="project-highlights">
                {detail.highlights.map((item, index) => (
                  <li key={`${item}-${index}`}>{item}</li>
                ))}
              </ul>
            )}
            {detail.tech?.length > 0 && (
              <div className="project-tech">
                {detail.tech.map((tech, index) => (
                  <span key={`${tech}-${index}`} className="tech-badge">{tech}</span>
                ))}
              </div>
            )}
            {detail.githubUrl && (
              <a className="github-link" href={detail.githubUrl} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            )}
          </article>
        </div>
      )}

      {modalImage && (
        <div className="lightbox-overlay" role="dialog" aria-modal="true" aria-label="Image preview">
          <div className="lightbox-content">
            <button className="lightbox-close" aria-label="Close" onClick={() => setModalImage(null)}>✕</button>
            <div className="lightbox-main">
              <img src={modalImage} alt="preview" className="lightbox-image" />
            </div>
          </div>
          <div className="lightbox-backdrop" onClick={() => setModalImage(null)} />
        </div>
      )}

      {addOpen && (
        <div className="detail-overlay" onClick={() => setAddOpen(false)}>
          <form className="project-form" onClick={(event) => event.stopPropagation()} onSubmit={handleAddProject}>
            <div className="detail-head">
              <h3>Tambah proyek</h3>
              <button type="button" className="detail-close" aria-label="Tutup" onClick={() => setAddOpen(false)}>
                ×
              </button>
            </div>
            <p className="form-note">Panel ini terbuka setelah judul Work Experience & Project diklik lima kali.</p>
            <label>
              Judul
              <input name="title" value={form.title} onChange={updateField} required />
            </label>
            <div className="date-row">
              <label>
                Tanggal mulai
                <input type="date" name="startDate" value={form.startDate} onChange={updateField} required />
              </label>
              <label>
                Tanggal selesai
                <input type="date" name="endDate" value={form.endDate} onChange={updateField} required />
              </label>
            </div>
            <label>
              Peran
              <input name="company" value={form.company} onChange={updateField} placeholder="Web Developer – Nama instansi" required />
            </label>
            <label>
              Penjelasan
              <textarea name="description" value={form.description} onChange={updateField} rows={4} required />
            </label>
            <label>
              Poin penting
              <textarea name="highlights" value={form.highlights} onChange={updateField} rows={4} placeholder="Satu poin tiap baris" />
            </label>
            <label>
              Teknologi
              <input name="tech" value={form.tech} onChange={updateField} placeholder="React, Laravel, PostgreSQL" />
            </label>
            <label>
              Link GitHub
              <input name="githubUrl" value={form.githubUrl} onChange={updateField} placeholder="https://github.com/..." />
            </label>
            <label>
              Gambar
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(event) => setImageFile(event.target.files?.[0] || null)}
              />
            </label>
            {status && <p className="form-status">{status}</p>}
            <button type="submit" className="detail-btn" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan proyek"}
            </button>
            {extraProjects.length > 0 && (
              <ul className="extra-project-list">
                {extraProjects.map((project) => (
                  <li key={project.id}>
                    <span>{project.title}</span>
                    <button type="button" onClick={() => removeExtraProject(project)}>Hapus</button>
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

export default ExperienceSection;
