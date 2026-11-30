import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthProvider";

export function ItemPhoto({
  url,
  alt,
  className,
}: {
  url: string | undefined;
  alt: string;
  className: string;
}) {
  const { token } = useAuth();
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!url || !token) return;
    let objectUrl = "";
    let cancelled = false;
    fetch(`/api${url}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.blob() : null))
      .then((blob) => {
        if (!blob || cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => setSrc(null));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, token]);

  if (!src) return <div className={`${className} photo-empty`} aria-hidden="true" />;
  return <img className={className} src={src} alt={alt} />;
}
