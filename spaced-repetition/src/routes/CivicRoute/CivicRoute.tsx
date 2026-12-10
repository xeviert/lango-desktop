import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Award, Landmark, RotateCcw, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ScoreBadge } from '@/components/gamification/ScoreBadge';
import { StreakCounter } from '@/components/gamification/StreakCounter';
import { ConfettiEffect } from '@/components/gamification/ConfettiEffect';
import CivicApiService from '@/services/civic-api-service';
import { ResetDialog } from '../LearningRoute/components/ResetDialog';
import type { CivicHeadResponse, CivicAnswerResponse, CivicProgress } from '../../../../shared/types';

type View =
  | { kind: 'loading' }
  | { kind: 'question'; head: CivicHeadResponse; submitting: boolean }
  | { kind: 'result'; head: CivicHeadResponse; choice: string; result: CivicAnswerResponse }
  | { kind: 'done' };

const LETTERS = ['A', 'B', 'C', 'D'];

export default function CivicRoute() {
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [progress, setProgress] = useState<CivicProgress>({ total: 0, learned: 0, score: 0 });
  const [error, setError] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [showReset, setShowReset] = useState(false);

  const loadHead = useCallback(() => {
    return CivicApiService.getHead()
      .then((head) => {
        setError(null);
        setProgress({ total: head.total, learned: head.learned, score: head.score });
        setView(head.allLearned ? { kind: 'done' } : { kind: 'question', head, submitting: false });
      })
      .catch(() => setError('Could not load questions. Is the API running?'));
  }, []);

  useEffect(() => {
    loadHead();
  }, [loadHead]);

  const handleChoice = useCallback(
    (choice: string) => {
      if (view.kind !== 'question' || view.submitting) return;
      const head = view.head;
      setView({ ...view, submitting: true });
      CivicApiService.answer(head.question.id, choice)
        .then((result) => {
          setProgress({ total: result.total, learned: result.learned, score: result.score });
          setStreak((s) => (result.isCorrect ? s + 1 : 0));
          setView({ kind: 'result', head, choice, result });
        })
        .catch((err: Error) => {
          setError(err.message);
          setView({ kind: 'question', head, submitting: false });
        });
    },
    [view]
  );

  const handleReset = useCallback(() => {
    setShowReset(false);
    setStreak(0);
    CivicApiService.reset()
      .then(loadHead)
      .catch((err: Error) => setError(err.message));
  }, [loadHead]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [role="dialog"]')) return;
      if (view.kind === 'question') {
        const index = Number(e.key) - 1;
        const choice = view.head.question.choices[index];
        if (choice !== undefined) {
          e.preventDefault();
          handleChoice(choice);
        }
      } else if (view.kind === 'result' && e.key === 'Enter') {
        e.preventDefault();
        loadHead();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, handleChoice, loadHead]);

  const active = view.kind === 'question' || view.kind === 'result' ? view : null;

  return (
    <>
      <div className="flex justify-between items-center max-w-[900px] mx-auto px-4 mt-4 mb-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-gray-600">
          <Landmark className="w-4 h-4" />
          Examen civique — CSP
        </div>
        <Button
          variant="outline"
          size="sm"
          className="border-red-incorrect text-red-incorrect hover:bg-red-incorrect hover:text-white"
          onClick={() => setShowReset(true)}
        >
          <RotateCcw className="w-3.5 h-3.5 mr-1" />
          Reset
        </Button>
      </div>

      <section className="p-5 bg-gradient-to-br from-blue-400/[0.15] to-red-300/[0.12] rounded-xl shadow-card mx-auto mt-6 max-w-[900px]">
        <div className="max-w-[620px] mx-auto">
          <div className="flex items-center justify-center gap-3 mb-4">
            <ScoreBadge score={progress.score} />
            <StreakCounter streak={streak} />
          </div>

          {progress.total > 0 && (
            <div className="mb-5">
              <div className="flex justify-between text-xs text-gray-500 mb-1.5">
                <span>Questions de connaissance</span>
                <span className="font-semibold text-gray-700">
                  {progress.learned}/{progress.total} questions mastered
                </span>
              </div>
              <Progress value={progress.learned} max={progress.total} />
            </div>
          )}

          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {view.kind === 'loading' && !error && <p className="text-center text-gray-400 py-10">Loading…</p>}

          {active && (
            <div className="relative">
              {view.kind === 'result' && <ConfettiEffect trigger={view.result.isCorrect} />}
              <Card className="overflow-hidden">
                <CardContent className="py-6 px-6 space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[0.65rem] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 rounded-full px-2.5 py-1">
                      {active.head.question.category}
                    </span>
                    <span className="text-xs text-gray-400">
                      {active.head.streak}/{active.head.target} in a row
                    </span>
                  </div>

                  <h2 className="text-xl font-bold text-[#1a202c] leading-snug text-left">
                    {active.head.question.question}
                  </h2>

                  <div className="space-y-2.5">
                    {active.head.question.choices.map((choice, i) => (
                      <ChoiceButton
                        key={choice}
                        letter={LETTERS[i]}
                        text={choice}
                        state={choiceState(view, choice)}
                        disabled={view.kind !== 'question' || view.submitting}
                        onClick={() => handleChoice(choice)}
                      />
                    ))}
                  </div>

                  {view.kind === 'result' && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-col items-center gap-3 pt-1"
                    >
                      <div
                        className={cn(
                          'text-2xl font-extrabold',
                          view.result.isCorrect ? 'text-green-correct-text' : 'text-red-incorrect-text'
                        )}
                      >
                        {view.result.isCorrect ? 'Correct !' : 'Incorrect'}
                      </div>
                      {view.result.justLearned && (
                        <div className="inline-flex items-center gap-1.5 py-1 px-3 rounded-full bg-white border border-green-correct text-green-correct-text text-sm font-bold">
                          <Award className="w-4 h-4" />
                          Question mastered
                        </div>
                      )}
                      <Button
                        variant={view.result.isCorrect ? 'success' : 'warning'}
                        size="lg"
                        onClick={loadHead}
                        autoFocus
                      >
                        Next question
                      </Button>
                    </motion.div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {view.kind === 'done' && (
            <div className="text-center py-10 space-y-3">
              <Trophy className="w-14 h-14 mx-auto text-yellow-500" />
              <h2 className="text-2xl font-extrabold text-[#1a202c]">All questions mastered!</h2>
              <p className="text-gray-500">You answered all {progress.total} questions correctly. Reset to practise again.</p>
            </div>
          )}
        </div>
      </section>

      <ResetDialog open={showReset} onConfirm={handleReset} onCancel={() => setShowReset(false)} />
    </>
  );
}

type ChoiceState = 'idle' | 'correct' | 'wrong' | 'dimmed';

function choiceState(view: View, choice: string): ChoiceState {
  if (view.kind !== 'result') return 'idle';
  if (choice === view.result.correctAnswer) return 'correct';
  if (choice === view.choice) return 'wrong';
  return 'dimmed';
}

interface ChoiceButtonProps {
  letter: string;
  text: string;
  state: ChoiceState;
  disabled: boolean;
  onClick: () => void;
}

function ChoiceButton({ letter, text, state, disabled, onClick }: ChoiceButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-full flex items-center gap-3 text-left rounded-xl border-2 px-4 py-3 transition-all',
        state === 'idle' && 'border-gray-200 bg-white hover:border-blue-400 hover:bg-blue-50/50 cursor-pointer',
        state === 'correct' && 'border-green-correct bg-green-correct-bg text-green-correct-text',
        state === 'wrong' && 'border-red-incorrect bg-red-incorrect-bg text-red-incorrect-text',
        state === 'dimmed' && 'border-gray-200 bg-white opacity-50',
        disabled && state === 'idle' && 'cursor-default'
      )}
    >
      <span
        className={cn(
          'w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-sm font-bold',
          state === 'correct' && 'bg-green-correct text-white',
          state === 'wrong' && 'bg-red-incorrect text-white',
          (state === 'idle' || state === 'dimmed') && 'bg-gray-100 text-gray-500'
        )}
      >
        {letter}
      </span>
      <span className="font-medium">{text}</span>
    </button>
  );
}
