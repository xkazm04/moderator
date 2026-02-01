interface UserPanelProps {
  side: "left" | "right";
  label: string;
}

export function UserPanel({ side, label }: UserPanelProps) {
  return (
    <div className={`flex flex-col bg-white rounded-lg shadow-md p-4 min-w-[300px] ${
      side === "left" ? "border-l-4 border-blue-500" : "border-r-4 border-green-500"
    }`}>
      <div className="flex items-center gap-2 mb-4 pb-2 border-b">
        <div className={`w-3 h-3 rounded-full ${
          side === "left" ? "bg-blue-500" : "bg-green-500"
        }`} />
        <span className="font-medium text-gray-700">{label}</span>
      </div>
      <div className="flex-1 flex items-center justify-center text-gray-400">
        {/* Chat interface will be added in Phase 2 */}
        <span className="text-sm">Waiting to join...</span>
      </div>
    </div>
  );
}
