import { ThreePanelLayout } from "@/components/layout/ThreePanelLayout";
import { UserPanel } from "@/components/layout/UserPanel";
import { ModeratorPanel } from "@/components/layout/ModeratorPanel";

export default function Home() {
  return (
    <main>
      <ThreePanelLayout>
        <UserPanel side="left" label="User A" />
        <ModeratorPanel />
        <UserPanel side="right" label="User B" />
      </ThreePanelLayout>
    </main>
  );
}
