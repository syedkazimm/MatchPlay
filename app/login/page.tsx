import { redirect } from "next/navigation";
import AuthScreen from "@/components/AuthScreen";
import SignInForm from "@/components/SignInForm";
import { getCurrentUser } from "@/lib/auth";
import { homeFor } from "@/lib/roles";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in: MatchPlay" };

export default async function SignIn() {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return <AuthScreen><SignInForm /></AuthScreen>;
}
