import { Loader2, AlertTriangle } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import type { ModelStatusResponse } from '../../../../../shared/types';

interface ModelStatusBannerProps {
  model: ModelStatusResponse;
  onRetry: () => void;
}

export function ModelStatusBanner({ model, onRetry }: ModelStatusBannerProps) {
  if (model.status === 'ready') return null;

  if (model.status === 'error') {
    return (
      <div className="mb-5 p-4 rounded-xl bg-red-incorrect-bg border border-red-incorrect text-left">
        <div className="flex items-center gap-2 font-bold text-red-incorrect-text mb-1">
          <AlertTriangle className="w-4 h-4" />
          Speech model failed to load
        </div>
        <p className="text-xs text-gray-600 mb-3 break-words">{model.error}</p>
        <Button size="sm" variant="destructive" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }

  // Progress events only fire while downloading; a cached model loads in a few seconds with none.
  const downloading = model.progress > 0 && model.progress < 100;
  return (
    <div className="mb-5 p-4 rounded-xl bg-white/70 border border-blue-200 text-left">
      <div className="flex items-center gap-2 text-sm font-semibold text-blue-700 mb-1">
        <Loader2 className="w-4 h-4 animate-spin" />
        {downloading ? `Downloading speech model… ${model.progress}%` : 'Loading speech model…'}
      </div>
      {downloading && (
        <>
          <p className="text-xs text-gray-500 mb-2">
            One-time download (about 510 MB). After this, speech recognition runs fully offline.
          </p>
          <Progress value={model.progress} max={100} />
        </>
      )}
    </div>
  );
}
