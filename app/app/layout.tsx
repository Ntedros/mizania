import { Shell } from "@/components/shell";
import { requireSignedIn } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireSignedIn();
  return <Shell base="/app">{children}</Shell>;
}
