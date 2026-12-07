import { useEffect, useRef, useState } from "react";
import "../css/AboutSection.css";
import { clearStoredCv, loadStoredCv, saveStoredCv } from "../lib/cvStore";

const IconDownload = ({ className = "" }) => (
  <svg
    className={className}
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden
  >
    <path
      d="M21 15v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M7 10l5 5 5-5"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 15V3"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconEye = ({ className = "" }) => (
  <svg
    className={className}
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden
  >
    <path
      d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

const CV_PATH = "/assets/pdf/CV_PutriGeraldineAlexsandraSihombing.pdf";
const CV_FILE_NAME = "CV_PutriGeraldineAlexsandraSihombing.pdf";
const MAX_CV_BYTES = 8 * 1024 * 1024;

const AboutSection = () => {
  const encodedPath = encodeURI(CV_PATH);
  const [cvHref, setCvHref] = useState(encodedPath);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [uploading, setUploading] = useState(false);
  const blobUrlRef = useRef(null);
  const clickCountRef = useRef(0);
  const clickTimerRef = useRef(null);

  const rememberBlob = (blob) => {
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    const url = URL.createObjectURL(blob);
    blobUrlRef.current = url;
    setCvHref(url);
  };

  useEffect(() => {
    let active = true;
    loadStoredCv()
      .then((blob) => {
        if (active && blob) rememberBlob(blob);
      })
      .catch(() => {});

    return () => {
      active = false;
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      clearTimeout(clickTimerRef.current);
    };
  }, []);

  const handleDownload = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(cvHref, { method: "GET" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = CV_FILE_NAME;
      link.style.display = "none";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 100);
    } catch (error) {
      console.error("Download error:", error);
      try {
        window.open(cvHref, "_blank", "noopener,noreferrer");
      } catch (openError) {
        console.error("Failed to open CV:", openError);
        alert("Gagal mendownload CV. Silakan coba lagi atau hubungi saya melalui email.");
      }
    }
  };

  const openUploader = () => {
    clickCountRef.current += 1;
    clearTimeout(clickTimerRef.current);
    if (clickCountRef.current >= 5) {
      clickCountRef.current = 0;
      setUploadOpen(true);
      setUploadStatus("");
      return;
    }
    clickTimerRef.current = setTimeout(() => {
      clickCountRef.current = 0;
    }, 1500);
  };

  const handleCvUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setUploadStatus("Pilih file PDF.");
      return;
    }
    if (file.size > MAX_CV_BYTES) {
      setUploadStatus("Ukuran maksimal 8 MB.");
      return;
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const header = String.fromCharCode(...bytes.slice(0, 5));
    if (header !== "%PDF-") {
      setUploadStatus("File ini bukan PDF yang valid.");
      return;
    }

    setUploading(true);
    setUploadStatus("");
    const pdfBlob = new Blob([bytes], { type: "application/pdf" });

    try {
      let savedToProject = false;
      try {
        const res = await fetch("/api/cv", {
          method: "POST",
          headers: { "Content-Type": "application/pdf" },
          body: bytes,
        });
        savedToProject = res.ok;
      } catch {
        savedToProject = false;
      }

      if (savedToProject) {
        await clearStoredCv();
        if (blobUrlRef.current) {
          URL.revokeObjectURL(blobUrlRef.current);
          blobUrlRef.current = null;
        }
        setCvHref(`${encodedPath}?t=${Date.now()}`);
        setUploadStatus("CV di proyek sudah diganti. Pengunjung mendapat file ini setelah situs dipublikasikan ulang.");
        return;
      }

      await saveStoredCv(pdfBlob);
      rememberBlob(pdfBlob);
      setUploadStatus("CV tersimpan di browser ini. Pengunjung lain tetap mengunduh file CV yang ada di situs.");
    } catch (error) {
      console.error("CV save error:", error);
      setUploadStatus("CV gagal disimpan. Coba lagi.");
    } finally {
      setUploading(false);
    }
  };

  const resetStoredCv = async () => {
    await clearStoredCv();
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    setCvHref(encodedPath);
    setUploadStatus("Browser ini kembali memakai file CV bawaan situs.");
  };

  return (
    <section id="about" className="about-section fade-in">
      <div className="about-container">
        {/* LEFT */}
        <div className="about-info">
          <h2 className="sec-title">
            About <span>Me</span>
          </h2>
          <p className="sec-desc">Turning ideas into interactive digital experiences 🚀</p>
          <p className="about-text">
            I am an Information Technology graduate from Del Institute of Technology with hands-on experience in web
            development, software testing, and quality assurance. I have built web applications, tested how features behave,
            reported bugs, and checked that each part works as expected. Through technology-based organizational
            activities, I have strengthened my teamwork, communication, and adaptability. I am detail-oriented and motivated
            to solve problems, and I am eager to contribute to a web development or quality assurance team.
          </p>

          <div className="flex gap-2">
            {/* VIEW button: buka di tab baru */}
            <a
              className="btn-outline flex items-center gap-2"
              href={cvHref}
              target="_blank"
              rel="noopener noreferrer"
              title="Lihat CV (buka di tab baru)"
            >
            </a>

            {/* DOWNLOAD button: pakai fetch -> blob */}
            <button
              className="wow"
              onClick={handleDownload}
              title="Download CV"
              type="button"
            >
              <IconDownload />
              <span>Download CV</span>
            </button>
          </div>
        </div>

        {/* RIGHT */}
        <div className="about-cards">
          <div className="profile-card glass-card">
            <h3 className="profile-name">
              <button type="button" className="profile-name-btn" onClick={openUploader}>
                Putri Geraldine
              </button>
            </h3>
            <p className="profile-role">
              <span>Web Developer & Quality Assurance</span>
              <span>
                Web Development,
                <br />
                Software Testing & Quality Assurance
              </span>
            </p>
            <p className="profile-note">Focused on reliable web applications and software quality</p>
          </div>

          <a className="contact-card glass-card" href="tel:+6281275647104">
            📞 <span>+62 812-7564-7104</span>
          </a>

          <a className="contact-card glass-card" href="mailto:putrigeraldine@gmail.com">
            ✉️ <span>putrisihombing180705@gmail.com</span>
          </a>

          <a className="contact-card glass-card" href="https://putrigeraldine.my.id" target="_blank" rel="noreferrer">
            🔗 <span>putrigeraldine.my.id</span>
          </a>

          <div className="contact-card glass-card">
            📍 <span>Sumatera Utara, Indonesia</span>
          </div>
        </div>
      </div>

      {uploadOpen && (
        <div className="cv-upload-backdrop" onClick={() => setUploadOpen(false)}>
          <form
            className="cv-upload-panel"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => event.preventDefault()}
          >
            <div className="cv-upload-head">
              <h3>Ganti CV</h3>
              <button type="button" className="cv-upload-close" onClick={() => setUploadOpen(false)} aria-label="Tutup">
                ×
              </button>
            </div>
            <p>Pilih PDF baru. Panel ini terbuka setelah nama di kartu profil diklik lima kali.</p>
            <label className="cv-upload-file">
              <input type="file" accept="application/pdf,.pdf" onChange={handleCvUpload} disabled={uploading} />
              <span>{uploading ? "Menyimpan..." : "Pilih file PDF"}</span>
            </label>
            {uploadStatus && <p className="cv-upload-status">{uploadStatus}</p>}
            <button type="button" className="cv-upload-reset" onClick={resetStoredCv} disabled={uploading}>
              Pakai CV bawaan situs
            </button>
          </form>
        </div>
      )}
    </section>
  );
};

export default AboutSection;
