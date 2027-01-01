import { Announcement } from "@web/components/announcement";
import { AppSidebar } from "@web/components/app-sidebar";
import { CoeResultsLive } from "@web/components/coe-results-live";
import { Footer } from "@web/components/footer";
import { NotificationPrompt } from "@web/components/notification-prompt";
import { SurveyPrompt } from "@web/components/survey-prompt";
import type { ReactNode } from "react";

export default function MainLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <div className="min-h-screen text-foreground">
      <NotificationPrompt />
      <SurveyPrompt />
      <CoeResultsLive />

      {/*
        The page runs the full width of the card beside the sidebar; there is
        no max width. Sidebar.Main renders the <main> element itself.
      */}
      <AppSidebar announcement={<Announcement />}>
        {children}
        <Footer />
      </AppSidebar>
    </div>
  );
}
