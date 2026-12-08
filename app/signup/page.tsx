import { redirect } from "next/navigation";
import AuthScreen from "@/components/AuthScreen";
import SignUpForm from "@/components/SignUpForm";
import { getCurrentUser } from "@/lib/auth";
import { homeFor } from "@/lib/roles";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create account: MatchPlay" };

export default async function SignUp({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return <AuthScreen><SignUpForm initialType={type === "venue" ? "VENUE" : "PLAYER"} /></AuthScreen>;
}
