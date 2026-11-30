import { useState } from 'react';
import { Disc3 } from 'lucide-react';

interface CoverArtProps {
  src?: string;
  title: string;
  accentHex?: string;
  sizeClass?: string;
  roundedClass?: string;
}

export function CoverArt({
  src,
  title,
  accentHex = '#F59E0B',
  sizeClass = 'w-11 h-11',
  roundedClass = 'rounded-md',
}: CoverArtProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} relative overflow-hidden shrink-0 border border-[#262932] bg-[#181B22] flex items-center justify-center`}
        aria-label={`Sampul album ${title}`}
      >
        <div
          className="absolute inset-0 opacity-20"
          style={{
            background: `radial-gradient(circle at 30% 30%, ${accentHex}, transparent 70%)`,
          }}
        />
        <Disc3 className="w-1/2 h-1/2 text-zinc-400 relative z-10" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`Sampul album ${title}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} ${roundedClass} object-cover shrink-0 border border-[#262932] bg-[#181B22]`}
    />
  );
}
