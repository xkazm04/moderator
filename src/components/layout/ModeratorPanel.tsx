import { ModeratorSilhouette } from "@/components/ui/ModeratorSilhouette";

export function ModeratorPanel() {
  return (
    <div className="flex flex-col items-center justify-center px-8 py-4 min-w-[200px]">
      <ModeratorSilhouette />
      <div className="mt-6 text-center">
        <p className="text-sm text-gray-500">AI Moderator</p>
        <p className="text-xs text-gray-400 mt-1">Ready to facilitate</p>
      </div>
    </div>
  );
}
