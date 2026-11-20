import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { UserExtraTools } from "@/components/user/user-extra-tools";

export default async function UserExtraToolsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return <UserExtraTools />;
}
