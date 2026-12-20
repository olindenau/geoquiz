import type { QuizQuestion } from '../data/questions';

export type QuestionImportResult = {
  questions: QuizQuestion[];
  errors: string[];
};

type UnknownRecord = Record<string, unknown>;

export const QUESTION_IMPORT_FORMAT = `JSON: Ein Array von Fragen oder ein Objekt mit "questions".
CSV: Kopfzeile mit question, answers, correctIndex, category, language.
Optional: id und bibleRef. Alternativ answers durch answerA, answerB,
answerC und answerD ersetzen. Mehrere Antworten in "answers" mit | trennen,
z. B. "Noah|Abraham|Mose|David". correctIndex ist 0 (A) bis 3 (D).
Pflichtfelder: question, category, language, correctIndex und vier Antworten.`;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function parseAnswers(value: unknown): [string, string, string, string] | null {
  let values: unknown[] = [];
  if (Array.isArray(value)) {
    values = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          values = parsed;
        }
      } catch {
        return null;
      }
    } else {
      values = trimmed.split('|');
    }
  }

  if (values.length !== 4 || values.some((answer) => typeof answer !== 'string')) {
    return null;
  }
  const answers = values.map((answer) => (answer as string).trim());
  if (answers.some((answer) => answer.length === 0)) {
    return null;
  }
  return answers as [string, string, string, string];
}

function normalizeQuestion(
  value: unknown,
  index: number,
): { question: QuizQuestion | null; error: string | null } {
  if (!isRecord(value)) {
    return { question: null, error: `Eintrag ${index + 1}: erwartet ein Objekt.` };
  }

  const questionText = text(value.question);
  const category = text(value.category);
  const language = text(value.language).toLowerCase();
  const answers = parseAnswers(value.answers);
  const correctIndexText = text(value.correctIndex);
  const correctIndex =
    typeof value.correctIndex === 'number'
      ? value.correctIndex
      : correctIndexText.length > 0
        ? Number(correctIndexText)
        : Number.NaN;
  const id = text(value.id) || `import-${index + 1}`;
  const bibleRef = text(value.bibleRef);

  if (!questionText) {
    return { question: null, error: `Eintrag ${index + 1}: "question" fehlt.` };
  }
  if (!category) {
    return { question: null, error: `Eintrag ${index + 1}: "category" fehlt.` };
  }
  if (!language) {
    return { question: null, error: `Eintrag ${index + 1}: "language" fehlt.` };
  }
  if (!answers) {
    return {
      question: null,
      error: `Eintrag ${index + 1}: "answers" muss genau vier nichtleere Antworten enthalten.`,
    };
  }
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    return {
      question: null,
      error: `Eintrag ${index + 1}: "correctIndex" muss 0, 1, 2 oder 3 sein.`,
    };
  }

  return {
    question: {
      id,
      question: questionText,
      answers,
      correctIndex,
      ...(bibleRef ? { bibleRef } : {}),
      category,
      language,
      isBuiltIn: false,
    },
    error: null,
  };
}

function parseJsonQuestions(content: string): QuestionImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error('Die JSON-Datei konnte nicht gelesen werden. Bitte prüfe die Syntax.');
  }

  const rows = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.questions)
      ? parsed.questions
      : null;
  if (!rows) {
    throw new Error('Die JSON-Datei muss ein Array oder ein Objekt mit "questions" enthalten.');
  }

  const questions: QuizQuestion[] = [];
  const errors: string[] = [];
  rows.forEach((row, index) => {
    const result = normalizeQuestion(row, index);
    if (result.question) {
      questions.push(result.question);
    }
    if (result.error) {
      errors.push(result.error);
    }
  });
  return { questions, errors };
}

function detectDelimiter(line: string): string {
  const candidates = [',', ';', '\t'];
  let best = ',';
  let bestCount = -1;
  for (const candidate of candidates) {
    const count = line.split(candidate).length - 1;
    if (count > bestCount) {
      best = candidate;
      bestCount = count;
    }
  }
  return best;
}

/** CSV-Parser mit Anführungszeichen und Zeilenumbrüchen in Feldern. */
function parseCsvRows(content: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];
    if (quoted) {
      if (character === '"' && content[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === delimiter) {
      row.push(field);
      field = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && content[index + 1] === '\n') {
        index += 1;
      }
      row.push(field);
      field = '';
      if (row.some((value) => value.trim().length > 0)) {
        rows.push(row);
      }
      row = [];
    } else {
      field += character;
    }
  }

  row.push(field);
  if (row.some((value) => value.trim().length > 0)) {
    rows.push(row);
  }
  return rows;
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_-]/g, '');
}

function parseCsvQuestions(content: string): QuestionImportResult {
  const firstLine = content.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = detectDelimiter(firstLine);
  const rows = parseCsvRows(content, delimiter);
  if (rows.length < 2) {
    throw new Error('Die CSV-Datei enthält keine Fragenzeilen.');
  }

  const headers = rows[0].map(normalizeHeader);
  const rowToRaw = (row: string[]): UnknownRecord => {
    const raw: UnknownRecord = {};
    row.forEach((value, index) => {
      const header = headers[index];
      if (!header) {
        return;
      }
      if (header === 'correctindex') {
        raw.correctIndex = value;
      } else if (header === 'bibleref') {
        raw.bibleRef = value;
      } else if (/^answer[abcd]$/.test(header)) {
        const answerIndex = header.charCodeAt(6) - 97;
        const answers = Array.isArray(raw.answers) ? (raw.answers as unknown[]) : [];
        answers[answerIndex] = value;
        raw.answers = answers;
      } else {
        raw[header] = value;
      }
    });
    return raw;
  };

  const questions: QuizQuestion[] = [];
  const errors: string[] = [];
  rows.slice(1).forEach((row, index) => {
    const raw = rowToRaw(row);
    // answerA–D werden zu einem Answers-Array zusammengesetzt.
    if (Array.isArray(raw.answers)) {
      raw.answers = (raw.answers as unknown[]).map((answer) => answer ?? '');
    }
    const result = normalizeQuestion(raw, index);
    if (result.question) {
      questions.push(result.question);
    }
    if (result.error) {
      errors.push(`CSV-Zeile ${index + 2}: ${result.error.replace(`Eintrag ${index + 1}: `, '')}`);
    }
  });
  return { questions, errors };
}

/** Liest JSON oder CSV und überspringt ungültige Einträge mit verständlichen Hinweisen. */
export function parseQuestionImport(content: string, fileName = ''): QuestionImportResult {
  const isJson = fileName.toLowerCase().endsWith('.json') || content.trim().startsWith('{') || content.trim().startsWith('[');
  const result = isJson ? parseJsonQuestions(content) : parseCsvQuestions(content);
  if (result.questions.length === 0) {
    throw new Error(
      result.errors.length > 0
        ? `Es konnten keine Fragen importiert werden. ${result.errors.slice(0, 3).join(' ')}`
        : 'Die Datei enthält keine gültigen Fragen.',
    );
  }
  return result;
}
