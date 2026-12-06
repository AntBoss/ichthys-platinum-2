export const BACKEND = process.env.REACT_APP_BACKEND_URL || "";
export const API = `${BACKEND}/api`;
export const SITE_URL = (process.env.REACT_APP_SITE_URL || "").replace(/\/$/, "");
export const EASE = [0.22, 1, 0.36, 1];

export const ASSETS = {
  logo: "https://customer-assets-eiarnc6j.emergentagent.net/job_e426bfc4-378c-4ddf-b03f-f4ed5508cbf6/artifacts/f1bfd361e5e91f73_ZAIR%20Elegant%20Serif%20Logo.webp",
  symbol: "https://customer-assets-eiarnc6j.emergentagent.net/job_e426bfc4-378c-4ddf-b03f-f4ed5508cbf6/artifacts/701c2b031cfe82d2_Bold%20Black%20Ichthys%20Fish%20Symbol.png",
  render: "https://customer-assets-eiarnc6j.emergentagent.net/job_e426bfc4-378c-4ddf-b03f-f4ed5508cbf6/artifacts/c82d4a0eb18eb8be_Chloe%20Icthys%20Diagonal%20Rendering.jpg",
  bracelet: "https://customer-assets-eiarnc6j.emergentagent.net/job_ichthys-platinum--39qb730y/artifacts/ef3cecaab208a52a_image.png",
  pave: "https://customer-assets-eiarnc6j.emergentagent.net/job_ichthys-platinum--39qb730y/artifacts/0f60644e86ac7592_Gemini_Generated_Image_mncottmncottmnco.webp",
  slate: "https://customer-assets-eiarnc6j.emergentagent.net/job_ichthys-platinum--39qb730y/artifacts/9d07a1110f1af0aa_Gemini_Generated_Image_5ikfm95ikfm95ikf.webp",
  wrist: "https://customer-assets-eiarnc6j.emergentagent.net/job_ichthys-platinum--39qb730y/artifacts/998d141232145730_Gemini_Generated_Image_diih5idiih5idiih.webp",
  box: "https://static.prod-images.emergentagent.com/jobs/e426bfc4-378c-4ddf-b03f-f4ed5508cbf6/images/4c034fc21436f15ef2e949920df762f60b87ebc98f46b26c107f089933c3bf82.jpeg",
};

export const AVAILABILITY = ["Private Enquiry", "Private Collection", "Available", "Reserved", "Acquired", "Not for Sale"];

export const NAV_LEFT = [];
export const NAV_RIGHT = [
  { to: "/the-maison", label: "The Maison" },
  { to: "/contact", label: "Contact" },
];

export const mediaUrl = (src) => (!src ? "" : src.startsWith("/api/") ? `${BACKEND}${src}` : src);
export const isVideo = (src) => /\.(mp4|webm)(\?|$)/i.test(src || "");
export const paragraphs = (t) => (t || "").split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
export const abs = (path) => `${SITE_URL}${path}`;
