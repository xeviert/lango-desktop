import config from '../config';
import type { AnswerLang, LanguageAndWordsResponse, HeadResponse, GuessResponse } from '../../../shared/types';

const LanguageApiService = {
  getLanguageAndWords(): Promise<LanguageAndWordsResponse> {
    return fetch(`${config.API_ENDPOINT}/language`).then((res) => {
      if (!res.ok) {
        return res.json().then((e) => {
          return Promise.reject(e);
        });
      } else return res.json();
    });
  },

  getCurrentWord(lang: AnswerLang): Promise<HeadResponse> {
    return fetch(`${config.API_ENDPOINT}/language/head?lang=${lang}`).then((res) => {
      if (!res.ok) {
        return res.json().then((e) => {
          return Promise.reject(e);
        });
      } else {
        return res.json();
      }
    });
  },

  handleSubmitGuess(guess: string, lang: AnswerLang): Promise<GuessResponse> {
    return fetch(`${config.API_ENDPOINT}/language/guess`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ guess, lang }),
    }).then((res) => {
      if (!res.ok) {
        return res.json().then((e) => {
          return Promise.reject(e);
        });
      } else {
        return res.json();
      }
    });
  },
  resetCounts(lang: AnswerLang): Promise<HeadResponse> {
    return fetch(`${config.API_ENDPOINT}/language/reset?lang=${lang}`, {
      method: 'POST',
    }).then((res) => {
      if (!res.ok) {
        return res.json().then((e) => Promise.reject(e));
      } else return res.json();
    });
  },
};

export default LanguageApiService;
