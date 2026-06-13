import { redirect } from "next/navigation";
import { getMarkSession } from "@/lib/get-session";

export default async function MarkLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getMarkSession();
  if (!session.isLoggedIn) {
    redirect("/login");
  }
  return children;
}
