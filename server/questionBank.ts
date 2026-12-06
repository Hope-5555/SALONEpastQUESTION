import { PastQuestion } from '../src/types';
import { BECE_ALL_QUESTIONS } from '../src/data/questions/beceAll';
import { WASSCE_ARTS_COMMERCIAL_QUESTIONS } from '../src/data/questions/wassceArtsCommercial';
import { WASSCE_ENGLISH_QUESTIONS } from '../src/data/questions/wassceEnglish';
import { WASSCE_MATH_QUESTIONS } from '../src/data/questions/wassceMath';
import { WASSCE_SCIENCES_QUESTIONS } from '../src/data/questions/wassceSciences';

export const AVAILABLE_YEARS = [2024, 2023, 2022, 2021, 2020, 2019] as const;

export const PAST_QUESTIONS: PastQuestion[] = [
  ...WASSCE_MATH_QUESTIONS,
  ...WASSCE_ENGLISH_QUESTIONS,
  ...WASSCE_SCIENCES_QUESTIONS,
  ...WASSCE_ARTS_COMMERCIAL_QUESTIONS,
  ...BECE_ALL_QUESTIONS,
];

/**
 * Canonical 5 free preview past-paper questions unlocked for guests / unpaid users.
 * Keeping this set fixed prevents filter-enumeration scraping of the full 252-question bank.
 */
export const FREE_SAMPLE_QUESTION_IDS = new Set<string>([
  'q-math-2024',
  'q-eng-2024-1',
  'q-bio-2024',
  'q-bece-math-2024',
  'q-bece-sci-2024',
]);

const QUESTION_MAP = new Map<string, PastQuestion>(
  PAST_QUESTIONS.map((q) => [q.id, q])
);

export function getQuestionById(id: string): PastQuestion | undefined {
  return QUESTION_MAP.get(id);
}

export function parsePaperSortKey(paper: string): [number, number] {
  const paperMatch = paper.match(/Paper\s+(\d+)/i);
  const qMatch = paper.match(/Q(\d+)/i);
  const paperNum = paperMatch ? Number(paperMatch[1]) : 99;
  const qNum = qMatch ? Number(qMatch[1]) : 0;
  return [paperNum, qNum];
}

export function sortPastQuestions(items: PastQuestion[]): PastQuestion[] {
  return [...items].sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    const examCmp = a.exam.localeCompare(b.exam);
    if (examCmp !== 0) return examCmp;
    const subCmp = a.subjectName.localeCompare(b.subjectName);
    if (subCmp !== 0) return subCmp;
    const [pA, qA] = parsePaperSortKey(a.paper);
    const [pB, qB] = parsePaperSortKey(b.paper);
    return pA - pB || qA - qB;
  });
}

/**
 * Curated free quiz sampler IDs (up to 5 per subject) so visitors
 * can play interactive quizzes across all 13 subjects before upgrading.
 */
export const FREE_QUIZ_POOL_IDS: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {};
  for (const q of sortPastQuestions(PAST_QUESTIONS)) {
    if (!map[q.subjectId]) {
      map[q.subjectId] = [];
    }
    if (map[q.subjectId].length < 5) {
      map[q.subjectId].push(q.id);
    }
  }
  return map;
})();

export interface QuizPublicQuestion {
  id: string;
  exam: PastQuestion['exam'];
  subjectId: string;
  subjectName: string;
  topic: string;
  year: number;
  paper: string;
  difficulty: PastQuestion['difficulty'];
  questionText: string;
  options: PastQuestion['options'];
  relatedVideoId: string;
}

export function stripAnswerForQuiz(q: PastQuestion): QuizPublicQuestion {
  return {
    id: q.id,
    exam: q.exam,
    subjectId: q.subjectId,
    subjectName: q.subjectName,
    topic: q.topic,
    year: q.year,
    paper: q.paper,
    difficulty: q.difficulty,
    questionText: q.questionText,
    options: q.options,
    relatedVideoId: q.relatedVideoId,
  };
}
