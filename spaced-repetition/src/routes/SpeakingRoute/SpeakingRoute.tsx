import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, RotateCcw, Trophy } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ScoreBadge } from '@/components/gamification/ScoreBadge';
import { StreakCounter } from '@/components/gamification/StreakCounter';
import { AudioToggle } from '@/components/gamification/AudioToggle';
import { AnswerLangToggle } from '@/components/gamification/AnswerLangToggle';
import { useRecorder } from '@/hooks/useRecorder';
import SpeakingApiService from '@/services/speaking-api-service';
import { ResetDialog } from '../LearningRoute/components/ResetDialog';
import { SpeakingPrompt } from './components/SpeakingPrompt';
import { SpeakingResult } from './components/SpeakingResult';
import { ModelStatusBanner } from './components/ModelStatusBanner';
import type {
  AnswerLang,
  SpeakingHeadResponse,
  SpeakingAttemptResponse,
  SpeakingProgress,
  ModelStatusResponse,
} from '../../../../shared/types';

type View =
  | { kind: 'loading' }
  | { kind: 'prompt'; head: SpeakingHeadResponse; notice: string | null; checking: boolean }
  | { kind: 'result'; head: SpeakingHeadResponse; result: SpeakingAttemptResponse; overridden: boolean; learned: boolean }
  | { kind: 'done' };

function useSentenceAudio() {
  const current = useRef<HTMLAudioElement | null>(null);
  const stop = useCallback(() => {
    current.current?.pause();
    current.current = null;
  }, []);
  const play = useCallback(
    (id: number) => {
      stop();
      const audio = new Audio(`/audio/sentences/${id}.mp3`);
      current.current = audio;
      audio.play().catch(() => {});
    },
    [stop]
  );
  useEffect(() => stop, [stop]);
  return { play, stop };
}

export default function SpeakingRoute() {
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [progress, setProgress] = useState<SpeakingProgress>({ total: 0, learned: 0, score: 0 });
  const [model, setModel] = useState<ModelStatusResponse>({ status: 'loading', progress: 0 });
  const [error, setError] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [showReset, setShowReset] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(() => localStorage.getItem('lango-audio-enabled') !== 'false');
  const [answerLang, setAnswerLang] = useState<AnswerLang>(() =>
    localStorage.getItem('lango-answer-lang') === 'es' ? 'es' : 'en'
  );
  const sentenceAudio = useSentenceAudio();

  const loadHead = useCallback(() => {
    return SpeakingApiService.getHead()
      .then((head) => {
        setError(null);
        setProgress({ total: head.total, learned: head.learned, score: head.score });
        setView(head.allSentencesLearned ? { kind: 'done' } : { kind: 'prompt', head, notice: null, checking: false });
      })
      .catch(() => setError('Could not load sentences. Is the API running?'));
  }, []);

  useEffect(() => {
    loadHead();
  }, [loadHead]);

  const loadModel = useCallback(() => {
    SpeakingApiService.loadModel()
      .then(setModel)
      .catch(() => setModel({ status: 'error', progress: 0, error: 'Could not reach the API.' }));
  }, []);

  useEffect(() => {
    loadModel();
  }, [loadModel]);

  useEffect(() => {
    if (model.status !== 'loading') return;
    const timer = window.setTimeout(() => {
      SpeakingApiService.getModelStatus().then(setModel).catch(() => {});
    }, 700);
    return () => window.clearTimeout(timer);
  }, [model]);

  const handleAudio = useCallback(
    (audio: Float32Array) => {
      if (view.kind !== 'prompt') return;
      const head = view.head;
      setView({ ...view, checking: true, notice: null });
      SpeakingApiService.submitAttempt(head.sentence.id, audio)
        .then((result) => {
          if (result.noSpeech) {
            setView({ kind: 'prompt', head, checking: false, notice: "Didn't catch that. Try speaking a little louder." });
            return;
          }
          setProgress({ total: result.total, learned: result.learned, score: result.score });
          setStreak((s) => (result.isCorrect ? s + 1 : 0));
          setView({ kind: 'result', head, result, overridden: false, learned: result.justLearned });
        })
        .catch((err: Error) => setView({ kind: 'prompt', head, checking: false, notice: err.message }));
    },
    [view]
  );

  const recorder = useRecorder(handleAudio);

  const handleMic = useCallback(() => {
    if (recorder.state === 'recording') recorder.stop();
    else {
      sentenceAudio.stop();
      recorder.start();
    }
  }, [recorder, sentenceAudio]);

  const handleOverride = useCallback(() => {
    if (view.kind !== 'result') return;
    SpeakingApiService.override(view.result.sentenceId)
      .then((res) => {
        setProgress({ total: res.total, learned: res.learned, score: res.score });
        setStreak((s) => s + 1);
        setView({ ...view, overridden: true, learned: res.justLearned });
      })
      .catch((err: Error) => setError(err.message));
  }, [view]);

  const handleSkip = useCallback(() => {
    if (view.kind !== 'prompt') return;
    SpeakingApiService.skip(view.head.sentence.id)
      .then(loadHead)
      .catch((err: Error) => setError(err.message));
  }, [view, loadHead]);

  const handleNext = useCallback(() => {
    sentenceAudio.stop();
    loadHead();
  }, [loadHead, sentenceAudio]);

  const handleReset = useCallback(() => {
    setShowReset(false);
    setStreak(0);
    SpeakingApiService.reset()
      .then(loadHead)
      .catch((err: Error) => setError(err.message));
  }, [loadHead]);

  const handleChangeLang = useCallback((lang: AnswerLang) => {
    setAnswerLang(lang);
    localStorage.setItem('lango-answer-lang', lang);
  }, []);

  const toggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      localStorage.setItem('lango-audio-enabled', String(!prev));
      if (prev) sentenceAudio.stop();
      return !prev;
    });
  }, [sentenceAudio]);

  // Read-aloud prompts play the sentence first so it can be repeated back.
  const promptKey = view.kind === 'prompt' ? `${view.head.sentence.id}-${view.head.mode}` : null;
  useEffect(() => {
    if (view.kind === 'prompt' && view.head.mode === 'read' && audioEnabled) sentenceAudio.play(view.head.sentence.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promptKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, button, [role="dialog"]')) return;
      if (e.code === 'Space' && view.kind === 'prompt' && model.status === 'ready' && !view.checking) {
        e.preventDefault();
        handleMic();
      } else if (e.code === 'Enter' && view.kind === 'result') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, model.status, handleMic, handleNext]);

  const micState = view.kind === 'prompt' && view.checking ? 'checking' : recorder.state;

  return (
    <>
      <div className="flex justify-between items-center max-w-[900px] mx-auto px-4 mt-4 mb-3">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/">
            <ArrowLeft className="w-4 h-4 mr-1" />
            Home
          </Link>
        </Button>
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

      <section className="p-5 bg-gradient-to-br from-blue-400/[0.15] to-teal-300/[0.12] rounded-xl shadow-card mx-auto mt-6 max-w-[900px]">
        <div className="max-w-[560px] mx-auto">
          <div className="flex items-center justify-center gap-3 mb-4">
            <ScoreBadge score={progress.score} />
            <StreakCounter streak={streak} />
            <AudioToggle enabled={audioEnabled} onToggle={toggleAudio} />
            <AnswerLangToggle lang={answerLang} onChange={handleChangeLang} />
          </div>

          {progress.total > 0 && (
            <div className="mb-5">
              <div className="flex justify-between text-xs text-gray-500 mb-1.5">
                <span>Phase 2 — Speaking</span>
                <span className="font-semibold text-gray-700">
                  {progress.learned}/{progress.total} sentences mastered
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

          {recorder.error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{recorder.error}</AlertDescription>
            </Alert>
          )}

          {view.kind !== 'done' && <ModelStatusBanner model={model} onRetry={loadModel} />}

          {view.kind === 'loading' && !error && <p className="text-center text-gray-400 py-10">Loading…</p>}

          {view.kind === 'prompt' && (
            <SpeakingPrompt
              head={view.head}
              lang={answerLang}
              recorderState={micState}
              level={recorder.level}
              modelReady={model.status === 'ready'}
              notice={view.notice}
              onListen={() => sentenceAudio.play(view.head.sentence.id)}
              onMic={handleMic}
              onSkip={handleSkip}
            />
          )}

          {view.kind === 'result' && (
            <SpeakingResult
              key={`${view.result.sentenceId}-${view.result.mode}`}
              result={view.result}
              lang={answerLang}
              overridden={view.overridden}
              learned={view.learned}
              onListen={() => sentenceAudio.play(view.result.sentenceId)}
              onOverride={handleOverride}
              onNext={handleNext}
            />
          )}

          {view.kind === 'done' && (
            <div className="text-center py-10 space-y-3">
              <Trophy className="w-14 h-14 mx-auto text-yellow-500" />
              <h2 className="text-2xl font-extrabold text-[#1a202c]">All sentences mastered!</h2>
              <p className="text-gray-500">You can read and say all {progress.total} sentences. Reset to practise again.</p>
            </div>
          )}
        </div>
      </section>

      <ResetDialog open={showReset} onConfirm={handleReset} onCancel={() => setShowReset(false)} />
    </>
  );
}
