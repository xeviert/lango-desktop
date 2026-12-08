import { useRef, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lightbulb } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { ScoreBadge } from '@/components/gamification/ScoreBadge';
import { StatsPills } from '@/components/gamification/StatsPills';
import { StreakCounter } from '@/components/gamification/StreakCounter';
import { AudioToggle } from '@/components/gamification/AudioToggle';
import { AnswerLangToggle } from '@/components/gamification/AnswerLangToggle';
import { useFrenchTTS } from '@/hooks/useFrenchTTS';
import type { AnswerLang } from '../../../../../shared/types';

interface GuessingViewProps {
  nextWord: string;
  hint: string | null;
  score: number;
  correctCount: number;
  incorrectCount: number;
  streak: number;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  answerLang: AnswerLang;
  onChangeLang: (lang: AnswerLang) => void;
  onGuess: (guess: string) => void;
}

export function GuessingView({
  nextWord,
  hint,
  score,
  correctCount,
  incorrectCount,
  streak,
  audioEnabled,
  onToggleAudio,
  answerLang,
  onChangeLang,
  onGuess,
}: GuessingViewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { speak } = useFrenchTTS();
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    setShowHint(false);
    inputRef.current?.focus();
    if (audioEnabled && nextWord) speak(nextWord);
  }, [nextWord]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = inputRef.current?.value.trim();
    if (value) {
      onGuess(value);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="text-center">
        <div className="flex items-center justify-center gap-3 mb-5">
          <ScoreBadge score={score} />
          <StreakCounter streak={streak} />
          <AudioToggle enabled={audioEnabled} onToggle={onToggleAudio} />
          <AnswerLangToggle lang={answerLang} onChange={onChangeLang} />
        </div>

        <Card className="border-b-4 border-b-blue-500 animate-float">
          <CardContent className="py-7 px-5 flex flex-col items-center gap-2">
            <span className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-gray-400">
              {answerLang === 'es' ? 'Traduce al español' : 'Translate to English'}
            </span>
            <motion.span
              key={nextWord}
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              className="text-4xl font-extrabold text-[#1a202c] block"
            >
              {nextWord}
            </motion.span>
            {hint && (showHint ? (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-2 max-w-md text-sm text-gray-600 italic"
              >
                {hint}
              </motion.p>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2 text-amber-600 border-amber-300 hover:bg-amber-50"
                onClick={() => {
                  setShowHint(true);
                  inputRef.current?.focus();
                }}
              >
                <Lightbulb className="w-3.5 h-3.5 mr-1" />
                {answerLang === 'es' ? 'Ver pista' : 'Show hint'}
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>

      <form onSubmit={handleSubmit} className="text-center space-y-3">
        <Label htmlFor="guess-input" className="text-blue-600 block">
          {answerLang === 'es' ? '¿Cuál es tu traducción?' : "What's your translation?"}
        </Label>
        <Input
          ref={inputRef}
          id="guess-input"
          name="guess-input"
          placeholder={answerLang === 'es' ? 'Escribe tu respuesta...' : 'Type your answer...'}
          className="w-4/5 mx-auto text-center h-12 text-base"
          required
          autoComplete="off"
        />
        <p className="text-xs text-gray-400">Press Enter to submit</p>
        <Button variant="gradient" size="lg" type="submit" className="w-4/5">
          Submit
        </Button>
      </form>

      <StatsPills correctCount={correctCount} incorrectCount={incorrectCount} className="mt-6" />
    </div>
  );
}
