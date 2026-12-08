import { cn } from '@/lib/utils';
import type { AnswerLang } from '../../../../shared/types';

interface AnswerLangToggleProps {
  lang: AnswerLang;
  onChange: (lang: AnswerLang) => void;
  className?: string;
}

const OPTIONS: { value: AnswerLang; label: string; title: string }[] = [
  { value: 'en', label: 'EN', title: 'Answer in English' },
  { value: 'es', label: 'ES', title: 'Responder en español' },
];

export function AnswerLangToggle({ lang, onChange, className }: AnswerLangToggleProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Answer language"
      className={cn('inline-flex h-9 rounded-full border-2 border-blue-500 bg-blue-50 p-0.5', className)}
    >
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={lang === o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={cn(
            'px-2.5 rounded-full text-xs font-bold transition-colors',
            lang === o.value ? 'bg-blue-500 text-white' : 'text-blue-600 hover:bg-blue-100',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
