// Application-wide constants and configuration values.
export const APP_NAME = "Quizora";

export const HOST_KEY = "host123";

export const STORAGE_KEYS = {
  PLAYER: "quizora_player",
  ADMIN_AUTH: "quizora_admin_auth",
  QUIZZES: "quizora_quizzes",
};

export const MAX_QUESTIONS = 20;

export const PLAYER_NAME_MIN = 2;

export const PLAYER_NAME_MAX = 20;

export const ADMIN_SESSION_KEY = "quizora_admin_session";

export const HOST_KEY_MAX_ATTEMPTS = 5;

export const LOCKOUT_SECONDS = 30;

export const DEFAULT_QUESTION_SECONDS = 10;

export const TITLE_MIN = 3;

export const TITLE_MAX = 60;

export const SECONDS_MIN = 5;

export const SECONDS_MAX = 60;

export const QUESTION_MIN = 5;

export const QUESTION_MAX = 200;

export const OPTION_MAX = 80;

export const MIN_QUESTIONS = 1;

export const HOST_KEY_MIN = 4;

export const HOST_KEY_MAX = 40;

export const SERVER_URL =
  import.meta.env.VITE_SERVER_URL || "http://localhost:4000";

export const RANK_DELAY_MAX_MS = 1500;

export const HOST_STATS_FALLBACK_MS = 3000;
