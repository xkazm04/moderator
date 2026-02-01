interface ThreePanelLayoutProps {
  children: React.ReactNode;
}

export function ThreePanelLayout({ children }: ThreePanelLayoutProps) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] min-h-screen gap-4 p-4 bg-gray-50">
      {children}
    </div>
  );
}
