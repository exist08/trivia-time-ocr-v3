
export interface TriviaItem {
  question: string;
  answer: string;
}

export interface MatchResult {
  item: TriviaItem;
  score: number;
}
