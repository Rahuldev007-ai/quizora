// Server configuration constants for Quizora live quiz backend.
export const PORT = 4000;
export const HOST_KEY = "host123";
export const CLIENT_ORIGIN = "http://localhost:5173";
export const MONGO_URL = process.env.MONGO_URL || "mongodb://localhost:27017";
export const MONGO_DB = process.env.MONGO_DB || "quizora";

export const NAME_MIN = 2;
export const NAME_MAX = 20;
export const PLAYER_ID_MIN = 8;
export const PLAYER_ID_MAX = 64;

export const TITLE_MIN = 3;
export const TITLE_MAX = 60;
export const SECONDS_MIN = 5;
export const SECONDS_MAX = 60;
export const MIN_QUESTIONS = 1;
export const MAX_QUESTIONS = 20;
export const QUESTION_MIN = 5;
export const QUESTION_MAX = 200;
export const OPTION_MAX = 80;

export const LEADERBOARD_SIZE = 10;
export const MAX_POINTS = 1000;
export const RESULT_DELAY_MS = 300;
export const ANSWER_RATE_LIMIT_MS = 200;
export const STATS_THROTTLE_MS = 1000;
