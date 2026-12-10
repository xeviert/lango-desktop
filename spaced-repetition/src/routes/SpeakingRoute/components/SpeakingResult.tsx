import { motion } from 'framer-motion';
import { Volume2, Award, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ConfettiEffect } from '@/components/gamification/ConfettiEffect';
import type { AnswerLang, SpeakingAttemptResponse } from '../../../../../shared/types';

interface SpeakingResultProps {
  result: SpeakingAttemptResponse;
  lang: AnswerLang;
  overridden: boolean;
  learned: boolean;
  onListen: () => void;
  onOverride: () => void;
  onNext: () => void;
}

export function SpeakingResult({ result, lang, overridden, learned, onListen, onOverride, onNext }: SpeakingResultProps) {
  const correct = result.isCorrect || overridden;

  return (
    <div className="relative">
      <ConfettiEffect trigger={result.isCorrect} />
      <Card
        className={cn(
          'border-l-[5px] overflow-hidden',
          correct ? 'bg-green-correct-bg border-l-green-correct' : 'bg-red-incorrect-bg border-l-red-incorrect'
        )}
      >
        <CardContent className="py-7 px-6 text-center space-y-5">
          <motion.div
            initial={result.isCorrect ? { scale: 0.3, opacity: 0 } : { x: 0 }}
            animate={result.isCorrect ? { scale: 1, opacity: 1 } : { x: [0, -4, 4, -4, 4, 0] }}
            transition={result.isCorrect ? { type: 'spring', stiffness: 300, damping: 15 } : { duration: 0.5 }}
            className={cn(
              'text-3xl font-extrabold tracking-tight',
              correct ? 'text-green-correct-text' : 'text-red-incorrect-text'
            )}
          >
            {overridden ? 'Marked correct' : result.isCorrect ? 'Correct!' : 'Not quite!'}
          </motion.div>

          {learned && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-1.5 py-1 px-3 rounded-full bg-white border border-green-correct text-green-correct-text text-sm font-bold"
            >
              <Award className="w-4 h-4" />
              Sentence mastered
            </motion.div>
          )}

          <div className="mx-auto max-w-[460px] py-3 px-4 rounded-xl border-2 border-gray-200 bg-white shadow-sm">
            <span className="block text-[0.65rem] font-bold uppercase tracking-wider text-gray-400 mb-1">
              We heard
            </span>
            <span className="text-lg text-gray-700 italic">“{result.transcript}”</span>
          </div>

          <div className="mx-auto max-w-[460px] py-3 px-4 rounded-xl border-2 border-green-correct bg-white shadow-sm">
            <span className="block text-[0.65rem] font-bold uppercase tracking-wider text-gray-400 mb-1">
              Sentence
            </span>
            <p className="text-xl font-bold leading-relaxed">
              {result.words.map((w, i) => (
                <span
                  key={i}
                  className={cn(
                    w.matched || overridden
                      ? 'text-green-correct-text'
                      : 'text-red-incorrect-text underline decoration-wavy decoration-red-incorrect/60 underline-offset-4'
                  )}
                >
                  {w.word}{' '}
                </span>
              ))}
            </p>
            <p className="text-sm text-gray-500 mt-1">{(lang === 'es' && result.spanish) || result.english}</p>
            <Button variant="ghost" size="sm" onClick={onListen} className="text-blue-600 mt-1">
              <Volume2 className="w-4 h-4" />
              Listen
            </Button>
          </div>

          <div className="flex flex-col items-center gap-2 pt-1">
            <Button variant={correct ? 'success' : 'warning'} size="lg" onClick={onNext} autoFocus>
              Next sentence
            </Button>
            {!correct && (
              <Button variant="ghost" size="sm" onClick={onOverride} className="text-gray-500">
                <CheckCircle2 className="w-4 h-4" />
                I said it right
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
