import type { SessionOptions } from "iron-session";

export type MarkSession = {
  isLoggedIn: boolean;
};

export const defaultSession: MarkSession = {
  isLoggedIn: false,
};

function sessionPassword(): string {
  const p = process.env.IRON_SESSION_PASSWORD;
  if (!p || p.length < 32) {
    throw new Error(
      "IRON_SESSION_PASSWORD must be set to a string of at least 32 characters",
    );
  }
  return p;
}

export function getSessionOptions(): SessionOptions {
  return {
    password: sessionPassword(),
    cookieName: "mark_session",
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    },
  };
}
