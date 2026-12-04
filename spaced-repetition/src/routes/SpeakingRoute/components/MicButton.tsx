import { motion } from 'framer-motion';
import { Mic, Square, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RecorderState } from '@/hooks/useRecorder';

interface MicButtonProps {
  state: RecorderState | 'checking';
  level: number;
  disabled: boolean;
  onClick: () => void;
}

export function MicButton({ state, level, disabled, onClick }: MicButtonProps) {
  const recording = state === 'recording';
  const busy = state === 'starting' || state === 'decoding' || state === 'checking';

  return (
    <div className="relative w-24 h-24 mx-auto">
      {recording && (
        <motion.div
          className="absolute inset-0 rounded-full bg-red-incorrect/25"
          animate={{ scale: 1 + level * 0.7 }}
          transition={{ duration: 0.08 }}
        />
      )}
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        aria-label={recording ? 'Stop recording' : 'Start recording'}
        className={cn(
          'relative w-24 h-24 rounded-full flex items-center justify-center text-white shadow-elevated transition-all duration-200 cursor-pointer',
          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300',
          'disabled:cursor-not-allowed disabled:opacity-50',
          recording
            ? 'bg-red-incorrect hover:brightness-95'
            : 'bg-gradient-to-br from-blue-500 to-teal-400 hover:brightness-110 hover:-translate-y-0.5'
        )}
      >
        {busy ? (
          <Loader2 className="w-9 h-9 animate-spin" />
        ) : recording ? (
          <Square className="w-8 h-8 fill-current" />
        ) : (
          <Mic className="w-10 h-10" />
        )}
      </button>
    </div>
  );
}
