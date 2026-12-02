import { redirect } from "next/navigation";
import { hasAdmin, isAuthenticated } from "@/lib/auth";

export default async function Home() {
  if (!(await hasAdmin())) redirect("/setup");
  if (!(await isAuthenticated())) redirect("/login");
  redirect("/dashboard");
}
