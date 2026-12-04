import { useState } from "react";
import { ExternalLink, Image as ImageIcon, Play, SquarePlay as Youtube } from "lucide-react";
import { Modal } from "./ui";

export function googleImagesUrl(name) {
  return `https://www.google.com/search?q=${encodeURIComponent(`${name} ejercicio gym`)}&udm=2`;
}

export function youtubeUrl(ex) {
  return ex.youtube || `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} ejercicio técnica`)}`;
}

/** Turns a watch/short/embed link into an embeddable URL; search links cannot be embedded. */
function embedUrl(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
    if (u.pathname.startsWith("/embed/")) return url;
    if (u.pathname === "/watch" && u.searchParams.get("v")) return `https://www.youtube-nocookie.com/embed/${u.searchParams.get("v")}`;
    if (u.pathname.startsWith("/shorts/")) return `https://www.youtube-nocookie.com/embed/${u.pathname.split("/")[2]}`;
  } catch {
    /* invalid url */
  }
  return null;
}

export function VideoButton({ exercise, className }) {
  const [open, setOpen] = useState(false);
  const url = youtubeUrl(exercise);
  const embed = embedUrl(url);
  return (
    <>
      <button
        onClick={() => setOpen(true)} aria-label={`Ver vídeo de ${exercise.name}`}
        className={className || "grid h-10 w-10 place-items-center rounded-full bg-accent text-accent-ink shadow-lg transition hover:scale-105"}
      >
        <Play className="h-4 w-4 fill-current" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={exercise.name} icon={<Youtube className="h-4 w-4 text-red-500" />} wide>
        {embed ? (
          <div className="aspect-video overflow-hidden rounded-xl bg-black">
            <iframe className="h-full w-full" src={embed} title={exercise.name} allow="encrypted-media; picture-in-picture" allowFullScreen />
          </div>
        ) : (
          <div className="grid aspect-video place-items-center rounded-xl bg-gradient-to-br from-surface2 to-black p-6 text-center">
            <div>
              <Youtube className="mx-auto mb-3 h-12 w-12 text-red-500" />
              <p className="mb-4 text-sm text-muted">Mira la técnica de <b className="text-ink">{exercise.name}</b> en YouTube.</p>
              <a href={url} target="_blank" rel="noopener noreferrer" className="btn-accent">
                Abrir en YouTube <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        )}
        {embed && (
          <a href={url} target="_blank" rel="noopener noreferrer" className="mt-3 block text-center text-xs text-muted hover:text-ink">
            ¿No se reproduce? Ábrelo en YouTube
          </a>
        )}
      </Modal>
    </>
  );
}

export function ImageSearchButton({ name }) {
  return (
    <a
      href={googleImagesUrl(name)} target="_blank" rel="noopener noreferrer" title="Ver imágenes del ejercicio"
      className="grid h-8 w-8 place-items-center rounded-lg bg-black/50 text-white backdrop-blur hover:bg-black/70"
    >
      <ImageIcon className="h-4 w-4" />
    </a>
  );
}
