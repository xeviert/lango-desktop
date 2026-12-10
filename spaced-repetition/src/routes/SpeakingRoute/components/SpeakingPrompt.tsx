import { motion } from 'framer-motion';
import { Volume2, SkipForward } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { RecorderState } from '@/hooks/useRecorder';
import type { AnswerLang, SpeakingHeadResponse } from '../../../../../shared/types';
import { MicButton } from './MicButton';
import { StepPills } from './StepPills';

interface SpeakingPromptProps {
  head: SpeakingHeadResponse;
  lang: AnswerLang;
  recorderState: RecorderState | 'checking';
  level: number;
  modelReady: boolean;
  notice: string | null;
  onListen: () => void;
  onMic: () => void;
  onSkip: () => void;
}

function hintFor(state: RecorderState | 'checking', modelReady: boolean): string {
  if (!modelReady) return 'Waiting for the speech model…';
  switch (state) {
    case 'starting': return 'Starting microphone…';
    case 'recording': return 'Listening… tap to stop';
    case 'decoding':
    case 'checking': return 'Checking…';
    default: return 'Tap the mic (or press Space) and speak';
  }
}

export function SpeakingPrompt({
  head,
  lang,
  recorderState,
  level,
  modelReady,
  notice,
  onListen,
  onMic,
  onSkip,
}: SpeakingPromptProps) {
  const reading = head.mode === 'read';
  const idle = recorderState === 'idle';
  const es = lang === 'es';
  const translation = (es && head.sentence.spanish) || head.sentence.english;

  return (
    <div className="space-y-6">
      <StepPills readCorrect={head.readCorrect} translateCorrect={head.translateCorrect} targets={head.targets} />

      <Card className="border-b-4 border-b-blue-500">
        <CardContent className="py-7 px-6 flex flex-col items-center gap-3 text-center">
          <span className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-gray-400">
            {reading ? (es ? 'Lee esto en voz alta' : 'Read this aloud') : es ? 'Dilo en francés' : 'Say this in French'}
          </span>
          <motion.p
            key={`${head.sentence.id}-${head.mode}`}
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            className="text-[1.75rem] leading-snug font-extrabold text-[#1a202c]"
          >
            {reading ? head.sentence.french : translation}
          </motion.p>
          {reading && <p className="text-sm text-gray-500">{translation}</p>}
          {reading && (
            <Button variant="ghost" size="sm" onClick={onListen} disabled={!idle} className="text-blue-600">
              <Volume2 className="w-4 h-4" />
              Listen
            </Button>
          )}
        </CardContent>
      </Card>

      <div className="text-center space-y-3">
        <MicButton state={recorderState} level={level} disabled={!modelReady} onClick={onMic} />
        <p className="text-sm text-gray-500" aria-live="polite">
          {hintFor(recorderState, modelReady)}
        </p>
        {notice && <p className="text-sm font-semibold text-orange-incorrect-btn">{notice}</p>}
      </div>

      <div className="text-center">
        <Button variant="ghost" size="sm" onClick={onSkip} disabled={!idle} className="text-gray-400">
          <SkipForward className="w-3.5 h-3.5" />
          Skip for now
        </Button>
      </div>
    </div>
  );
}
