import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { UserBots } from "@/components/user/user-bots";

export default async function UserBotsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return <UserBots />;
}
