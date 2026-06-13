import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import {
  defaultSession,
  getSessionOptions,
  type MarkSession,
} from "@/lib/session";

export async function getMarkSession() {
  const session = await getIronSession<MarkSession>(
    await cookies(),
    getSessionOptions(),
  );
  if (session.isLoggedIn === undefined) {
    session.isLoggedIn = defaultSession.isLoggedIn;
  }
  return session;
}
