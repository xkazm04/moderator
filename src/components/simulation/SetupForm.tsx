"use client";

import { useState } from "react";
import type { SimulationConfig, SpeakerConfig } from "@/lib/simulation/types";

interface SetupFormProps {
  onSubmit: (config: SimulationConfig) => void;
  isLoading?: boolean;
}

export function SetupForm({ onSubmit, isLoading = false }: SetupFormProps) {
  const [topics, setTopics] = useState("");
  const [speakerA, setSpeakerA] = useState<SpeakerConfig>({
    name: "",
    characteristics: "",
  });
  const [speakerB, setSpeakerB] = useState<SpeakerConfig>({
    name: "",
    characteristics: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Parse topics (one per line or comma-separated)
    const topicsList = topics
      .split(/[\n,]/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    if (topicsList.length === 0) {
      return;
    }

    onSubmit({
      topics: topicsList,
      speakerA,
      speakerB,
    });
  };

  const isValid =
    topics.trim().length > 0 &&
    speakerA.name.trim().length > 0 &&
    speakerA.characteristics.trim().length > 0 &&
    speakerB.name.trim().length > 0 &&
    speakerB.characteristics.trim().length > 0;

  // Input classes with subtle borders and soft focus states
  const inputClass = `w-full px-3 py-2 bg-surface-secondary border border-gray-300/40 dark:border-gray-700/40 rounded-lg
                      text-text-primary placeholder:text-text-muted text-sm
                      focus:outline-none focus:ring-0 focus:border-gray-400/60 dark:focus:border-gray-500/50
                      focus:shadow-sm focus:shadow-gray-400/20 dark:focus:shadow-gray-600/20
                      disabled:opacity-50 transition-all duration-200`;

  const textareaClass = `w-full px-3 py-2 bg-surface-secondary border border-gray-300/40 dark:border-gray-700/40 rounded-lg
                         text-text-primary placeholder:text-text-muted text-sm resize-none
                         focus:outline-none focus:ring-0 focus:border-gray-400/60 dark:focus:border-gray-500/50
                         focus:shadow-sm focus:shadow-gray-400/20 dark:focus:shadow-gray-600/20
                         disabled:opacity-50 transition-all duration-200`;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl mx-auto">
      {/* Topics Section */}
      <div className="space-y-2">
        <label className="block">
          <span className="text-sm font-tech tracking-wide text-text-secondary">
            DISCUSSION TOPICS
          </span>
          <span className="text-xs text-text-muted ml-2">
            (one per line or comma-separated)
          </span>
        </label>
        <textarea
          value={topics}
          onChange={(e) => setTopics(e.target.value)}
          placeholder="Enter topics for the simulated discussion...&#10;e.g., Climate change policy&#10;Technology and privacy&#10;Economic inequality"
          className={`${textareaClass} h-28`}
          disabled={isLoading}
        />
      </div>

      {/* Speakers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Speaker A - matching UserPanel left styling */}
        <div className="space-y-4 p-4 bg-surface-primary rounded-lg border-l-4 border-color-user-a panel-neon panel-neon-user-a panel-holographic">
          <div className="flex items-center gap-2 pb-2 panel-header-glow panel-header-user-a">
            <div className="w-3 h-3 rounded-full bg-color-user-a presence-indicator presence-indicator-user-a" />
            <span className="text-sm font-tech tracking-wide text-color-user-a">
              SPEAKER A
            </span>
          </div>

          <div className="space-y-2">
            <label className="block text-xs text-text-secondary font-tech">NAME</label>
            <input
              type="text"
              value={speakerA.name}
              onChange={(e) =>
                setSpeakerA((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="e.g., Dr. Sarah Chen"
              className={inputClass}
              disabled={isLoading}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs text-text-secondary font-tech">
              CHARACTERISTICS & BACKGROUND
            </label>
            <textarea
              value={speakerA.characteristics}
              onChange={(e) =>
                setSpeakerA((prev) => ({
                  ...prev,
                  characteristics: e.target.value,
                }))
              }
              placeholder="Describe this speaker's background, viewpoints, personality, and communication style..."
              className={`${textareaClass} h-24`}
              disabled={isLoading}
            />
          </div>
        </div>

        {/* Speaker B - matching UserPanel right styling */}
        <div className="space-y-4 p-4 bg-surface-primary rounded-lg border-r-4 border-color-user-b panel-neon panel-neon-user-b panel-holographic">
          <div className="flex items-center gap-2 pb-2 panel-header-glow panel-header-user-b">
            <div className="w-3 h-3 rounded-full bg-color-user-b presence-indicator presence-indicator-user-b" />
            <span className="text-sm font-tech tracking-wide text-color-user-b">
              SPEAKER B
            </span>
          </div>

          <div className="space-y-2">
            <label className="block text-xs text-text-secondary font-tech">NAME</label>
            <input
              type="text"
              value={speakerB.name}
              onChange={(e) =>
                setSpeakerB((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="e.g., Marcus Thompson"
              className={inputClass}
              disabled={isLoading}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs text-text-secondary font-tech">
              CHARACTERISTICS & BACKGROUND
            </label>
            <textarea
              value={speakerB.characteristics}
              onChange={(e) =>
                setSpeakerB((prev) => ({
                  ...prev,
                  characteristics: e.target.value,
                }))
              }
              placeholder="Describe this speaker's background, viewpoints, personality, and communication style..."
              className={`${textareaClass} h-24`}
              disabled={isLoading}
            />
          </div>
        </div>
      </div>

      {/* Submit Button - matching moderator accent */}
      <div className="flex justify-center pt-4">
        <button
          type="submit"
          disabled={!isValid || isLoading}
          className="px-8 py-3 bg-color-moderator/20 text-color-moderator border border-color-moderator/40 rounded-lg
                     font-tech tracking-wider uppercase
                     hover:bg-color-moderator/30 hover:border-color-moderator/60
                     disabled:opacity-50 disabled:cursor-not-allowed
                     transition-all duration-200 btn-interactive
                     shadow-md hover:shadow-color-moderator/20
                     focus:outline-none focus:ring-2 focus:ring-color-moderator/50 focus:ring-offset-2 focus:ring-offset-bg-primary"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-color-moderator/30 border-t-color-moderator rounded-full animate-smooth-spin" />
              Initializing...
            </span>
          ) : (
            "Configure Simulation"
          )}
        </button>
      </div>
    </form>
  );
}
