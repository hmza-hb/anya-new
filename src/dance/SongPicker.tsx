import type { SongSummary } from './types';

type SongPickerProps = {
  songs: readonly SongSummary[];
  activeSongId: string | null;
  onUnlock: () => void;
  onSelect: (id: string) => void;
  onStop: () => void;
  onClose: () => void;
};

export function SongPicker({
  songs,
  activeSongId,
  onUnlock,
  onSelect,
  onStop,
  onClose,
}: SongPickerProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-[#fff3f4]/60 backdrop-blur-[3px]"
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onClick={onClose}
    >
      <div
        className="flex min-w-[260px] flex-col gap-1 rounded-3xl border border-[#f3c9d2] bg-[#fffafb]/95 px-5 py-4 shadow-[0_18px_50px_rgba(140,14,47,0.14)]"
        onClick={(event) => event.stopPropagation()}
      >
        {songs.map((song) => (
          <button
            key={song.id}
            type="button"
            className="rounded-2xl px-5 py-3 text-left text-[#4a1124] transition-colors hover:bg-[#ffe8ed] active:bg-[#ffd9e2]"
            onPointerDown={onUnlock}
            onClick={() => onSelect(song.id)}
          >
            <div className="text-base font-semibold tracking-wide">{song.title}</div>
            <div className="text-xs text-[#a35a6e]">{song.subtitle}</div>
          </button>
        ))}
        {activeSongId && (
          <button
            type="button"
            className="mt-1 rounded-2xl border-t border-[#f3c9d2] px-5 py-2.5 text-left text-sm text-[#a35a6e] transition-colors hover:bg-[#ffe8ed]"
            onClick={onStop}
          >
            Stop song
          </button>
        )}
      </div>
    </div>
  );
}
