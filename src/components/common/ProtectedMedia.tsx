import React, { useEffect, useState } from 'react';
import { FileText, Film, Image as ImageIcon } from 'lucide-react';
import { getProtectedMediaUrl } from '../../services/api';
import { sanitizeUrl } from '../../utils/url';

interface ProtectedMediaProps {
  url: string;
  alt: string;
  className?: string;
  previewOnly?: boolean;
}

export const ProtectedMedia: React.FC<ProtectedMediaProps> = ({
  url,
  alt,
  className = 'w-full h-36 object-cover rounded-lg',
  previewOnly = false,
}) => {
  const safeInitial = sanitizeUrl(url);
  const [resolvedUrl, setResolvedUrl] = useState(
    safeInitial.startsWith('/api/v1/uploads/') ? '' : safeInitial
  );
  const [failed, setFailed] = useState(!safeInitial);

  useEffect(() => {
    let active = true;
    const sanitized = sanitizeUrl(url);
    if (!sanitized) {
      setFailed(true);
      setResolvedUrl('');
      return () => {
        active = false;
      };
    }
    setFailed(false);
    getProtectedMediaUrl(sanitized).then((next) => {
      if (!active) return;
      if (!next) {
        setFailed(true);
      } else {
        setResolvedUrl(next);
      }
    });
    return () => {
      active = false;
    };
  }, [url]);

  const lower = url.toLowerCase();
  const isVideo = lower.endsWith('.mp4') || lower.endsWith('.mov') || lower.endsWith('.webm');
  const isPdf = lower.endsWith('.pdf');

  if (failed || !resolvedUrl) {
    return (
      <div className="flex items-center justify-center p-6 rounded-lg bg-[#16161b] border border-zinc-800 text-zinc-500 text-xs gap-2">
        <ImageIcon className="w-4 h-4" />
        <span>{!resolvedUrl && !failed ? 'Loading secure media...' : 'Preview unavailable'}</span>
      </div>
    );
  }

  if (isPdf) {
    return (
      <a
        href={resolvedUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2.5 p-3 rounded-lg bg-[#16161b] border border-zinc-800 hover:border-[#D4AF37] text-xs text-zinc-200 transition-colors"
      >
        <FileText className="w-4 h-4 text-[#D4AF37] shrink-0" />
        <span className="truncate">{alt || 'Reference PDF Document'}</span>
      </a>
    );
  }

  if (isVideo) {
    return (
      <div className="relative rounded-lg overflow-hidden bg-black border border-zinc-800 w-full h-full">
        <video
          src={resolvedUrl}
          controls={!previewOnly}
          muted={previewOnly}
          playsInline
          preload="metadata"
          className={className}
          onError={() => setFailed(true)}
        />
        {failed && (
          <div className="p-4 flex items-center gap-2 text-xs text-zinc-400">
            <Film className="w-4 h-4 text-[#D4AF37]" />
            <span>Protected video attachment</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setFailed(true)}
    />
  );
};
