import type { AccessMode, ResultVisibility, VotingType } from "@/lib/types";

export function pickPollCoverAsset(poll: {
  votingType: VotingType;
  accessMode: AccessMode;
  resultVisibility: ResultVisibility;
}): { src: string; alt: string; kicker: string } {
  if (poll.votingType === "RANKED") {
    return {
      src: "/assets/poll-ranked.svg",
      alt: "Ilustrasi podium dan jalur transfer suara Instant-Runoff Voting",
      kicker: "Simulasi Peringkat IRV",
    };
  }
  if (poll.accessMode === "TOKEN_ONLY") {
    return {
      src: "/assets/poll-token.svg",
      alt: "Ilustrasi kartu token sekali pakai dan segel verifikasi",
      kicker: "Akses Token Sekali Pakai",
    };
  }
  if (poll.votingType === "RATING") {
    return {
      src: "/assets/poll-rating.svg",
      alt: "Ilustrasi instrumen evaluasi skala 1 sampai 5",
      kicker: "Instrumen Penilaian 1-5",
    };
  }
  return {
    src: "/assets/poll-sealed.svg",
    alt: "Ilustrasi kotak surat suara tersegel dan segel integritas",
    kicker: poll.resultVisibility === "SEALED_UNTIL_CLOSE" ? "Kotak Suara Tersegel" : "Pilihan Multi-Opsi",
  };
}

export function PollCoverArtwork({
  votingType,
  accessMode,
  resultVisibility,
}: {
  votingType: VotingType;
  accessMode: AccessMode;
  resultVisibility: ResultVisibility;
}) {
  const art = pickPollCoverAsset({ votingType, accessMode, resultVisibility });
  return (
    <div className="relative overflow-hidden border-b border-[#e5e0d5] bg-[#181715]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={art.src}
        alt={art.alt}
        width={480}
        height={150}
        className="h-32 w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
      />
      <span className="font-mono-code absolute bottom-2.5 left-3 rounded-md bg-[#141413]/85 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#d4a359] uppercase backdrop-blur-xs">
        {art.kicker}
      </span>
    </div>
  );
}

export function OfficialSealSvg({ valid = true }: { valid?: boolean }) {
  const ringColor = valid ? "#1B4D3E" : "#9F1239";
  const accentColor = valid ? "#D4A359" : "#FDA4AF";
  return (
    <svg
      viewBox="0 0 88 88"
      className="h-16 w-16 shrink-0"
      aria-hidden="true"
    >
      <circle cx="44" cy="44" r="40" fill={ringColor} fillOpacity="0.1" stroke={ringColor} strokeWidth="2" />
      <circle cx="44" cy="44" r="33" stroke={accentColor} strokeWidth="1.5" strokeDasharray="4 3" fill="none" />
      <circle cx="44" cy="44" r="24" fill={ringColor} />
      {valid ? (
        <path
          d="M34 44.5L41 51.5L55 36.5"
          stroke="#F6F4EF"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ) : (
        <path
          d="M36 36L52 52M52 36L36 52"
          stroke="#F6F4EF"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
}
