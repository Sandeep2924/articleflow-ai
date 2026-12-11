import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AuthForm } from "@/components/AuthForm";
import { TopicGeneratorForm } from "@/components/TopicGeneratorForm";
import { ArticleEditor } from "@/components/ArticleEditor";

describe("Frontend Components", () => {
  it("renders AuthForm in login and register modes", () => {
    const { rerender } = render(<AuthForm mode="login" />);
    expect(screen.getByText("Welcome back")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign In" })).toBeInTheDocument();

    rerender(<AuthForm mode="register" />);
    expect(screen.getByText("Create your account")).toBeInTheDocument();
    expect(screen.getByLabelText("Full Name")).toBeInTheDocument();
  });

  it("validates short topics in TopicGeneratorForm", () => {
    render(
      <TopicGeneratorForm
        defaultModel="gpt-4o-mini"
        defaultTone="informative"
        onGenerated={vi.fn()}
      />
    );

    const input = screen.getByLabelText("Article Topic");
    fireEvent.change(input, { target: { value: "AI" } });
    fireEvent.click(screen.getByRole("button", { name: /Generate Article/i }));

    expect(
      screen.getByText("Please enter a topic of at least 3 characters.")
    ).toBeInTheDocument();
  });

  it("renders ArticleEditor with live word count and action buttons", () => {
    render(
      <ArticleEditor
        article={{
          id: "art-1",
          userId: "user-1",
          topic: "Cloud Automation",
          title: "Cloud Automation Essentials",
          content: "First paragraph of the article.\n\nSecond paragraph here.",
          summary: "Summary",
          wordCount: 8,
          model: "gpt-4o-mini",
          provider: "n8n",
          workflowStatus: "completed",
          workflowExecutionId: "exec-1",
          errorMessage: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }}
        onUpdated={vi.fn()}
        onDeleted={vi.fn()}
      />
    );

    expect(screen.getByDisplayValue("Cloud Automation Essentials")).toBeInTheDocument();
    expect(screen.getByText("8 words")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Copy/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /TXT/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /PDF/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Regenerate/i })).toBeInTheDocument();
  });
});
