import { Shell } from "@/components/shell";

export const metadata = { title: { default: "Demo", template: "%s · Mizania demo" } };

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <Shell base="/demo" demo>
      {children}
    </Shell>
  );
}
