"use client";

import { ModeratorSilhouette } from "@/components/ui/ModeratorSilhouette";
import { useSSE } from "@/hooks/useSSE";
import { useState } from "react";

export function ModeratorPanel() {
  const { stream, chunks, isStreaming, error, reset } = useSSE();
  const [testMessage, setTestMessage] = useState("Hello, moderator!");

  const handleTest = () => {
    const threadId = `test-${Date.now()}`;
    stream(testMessage, threadId);
  };

  return (
    <div className="flex flex-col items-center justify-center px-8 py-4 min-w-[200px]">
      <ModeratorSilhouette />
      <div className="mt-6 text-center">
        <p className="text-sm text-gray-500">AI Moderator</p>
        <p className="text-xs text-gray-400 mt-1">
          {isStreaming ? "Processing..." : "Ready to facilitate"}
        </p>
      </div>

      {/* Test controls - for development */}
      <div className="mt-6 w-full max-w-xs space-y-2">
        <input
          type="text"
          value={testMessage}
          onChange={(e) => setTestMessage(e.target.value)}
          className="w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="Test message..."
        />
        <button
          onClick={handleTest}
          disabled={isStreaming}
          className="w-full px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isStreaming ? "Streaming..." : "Test SSE Connection"}
        </button>
        {chunks.length > 0 && (
          <button
            onClick={reset}
            className="w-full px-4 py-2 text-sm text-gray-600 border rounded-md hover:bg-gray-50"
          >
            Clear
          </button>
        )}
      </div>

      {/* Response display */}
      {(chunks.length > 0 || error) && (
        <div className="mt-4 w-full max-w-xs p-3 bg-white rounded-md shadow-sm border text-left">
          {error && (
            <p className="text-sm text-red-600 mb-2">Error: {error}</p>
          )}
          <div className="text-xs text-gray-600 space-y-1 max-h-40 overflow-y-auto">
            {chunks.map((chunk, i) => (
              <div key={i} className="border-b border-gray-100 pb-1">
                <span className="font-medium">{chunk.type}: </span>
                {chunk.type === "chunk" && (
                  <span className="text-gray-500">
                    {JSON.stringify(chunk.content).slice(0, 100)}...
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
