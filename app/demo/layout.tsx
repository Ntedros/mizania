import { Shell } from "@/components/shell";

export const metadata = { title: { default: "Demo", template: "%s · Mizania demo" }, robots: { index: true, follow: true } };

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <Shell base="/demo" demo>
      {children}
    </Shell>
  );
}
