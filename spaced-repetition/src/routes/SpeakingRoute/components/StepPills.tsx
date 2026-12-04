import { cn } from '@/lib/utils';

interface StepPillsProps {
  readCorrect: number;
  translateCorrect: number;
  targets: { read: number; translate: number };
}

function Dots({ filled, total, active }: { filled: number; total: number; active: boolean }) {
  return (
    <span className="flex gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            'w-2 h-2 rounded-full',
            i < filled ? 'bg-green-correct' : active ? 'bg-blue-300' : 'bg-gray-300'
          )}
        />
      ))}
    </span>
  );
}

export function StepPills({ readCorrect, translateCorrect, targets }: StepPillsProps) {
  const reading = readCorrect < targets.read;
  return (
    <div className="flex justify-center gap-2 text-xs font-semibold">
      <span
        className={cn(
          'flex items-center gap-2 py-1 px-3 rounded-full border',
          reading ? 'border-blue-400 text-blue-600 bg-white' : 'border-gray-200 text-gray-400'
        )}
      >
        Read aloud <Dots filled={Math.min(readCorrect, targets.read)} total={targets.read} active={reading} />
      </span>
      <span
        className={cn(
          'flex items-center gap-2 py-1 px-3 rounded-full border',
          !reading ? 'border-blue-400 text-blue-600 bg-white' : 'border-gray-200 text-gray-400'
        )}
      >
        Translate <Dots filled={translateCorrect} total={targets.translate} active={!reading} />
      </span>
    </div>
  );
}
