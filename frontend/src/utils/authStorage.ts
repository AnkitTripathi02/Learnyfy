const TOKEN_KEYS = ["token", "access_token"] as const;

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  role: string;
  [key: string]: unknown;
}

function clearTokens(storage: Storage) {
  TOKEN_KEYS.forEach((key) => storage.removeItem(key));
}

export function getAccessToken() {
  return (
    sessionStorage.getItem("token") ||
    localStorage.getItem("token") ||
    sessionStorage.getItem("access_token") ||
    localStorage.getItem("access_token")
  );
}

export function saveAuthSession(token: string, user: AuthUser, rememberMe: boolean) {
  clearTokens(localStorage);
  clearTokens(sessionStorage);

  const storage = rememberMe ? localStorage : sessionStorage;
  storage.setItem("token", token);
  storage.setItem("access_token", token);
  localStorage.setItem("user", JSON.stringify(user));

  if (rememberMe) {
    localStorage.setItem("rememberSession", "true");
  } else {
    localStorage.removeItem("rememberSession");
  }
}

export function saveRefreshedAccessToken(token: string) {
  const storage = localStorage.getItem("rememberSession") === "true"
    ? localStorage
    : sessionStorage;
  const otherStorage = storage === localStorage ? sessionStorage : localStorage;
  clearTokens(otherStorage);
  storage.setItem("token", token);
  storage.setItem("access_token", token);
}

export function hasRememberedSession() {
  return localStorage.getItem("rememberSession") === "true";
}

export function clearAuthSession() {
  clearTokens(localStorage);
  clearTokens(sessionStorage);
  localStorage.removeItem("user");
  localStorage.removeItem("rememberSession");
}
