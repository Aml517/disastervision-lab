"use client";

import * as React from "react";
import type { SegmentationInferenceResponse } from "@/types/research";

interface ResearchSessionContextValue {
  latestInference: SegmentationInferenceResponse | null;
  latestFilename: string | null;
  setLatestResult: (
    result: SegmentationInferenceResponse | null,
    filename?: string | null
  ) => void;
}

const ResearchSessionContext =
  React.createContext<ResearchSessionContextValue>({
    latestInference: null,
    latestFilename: null,
    setLatestResult: () => {},
  });

export function ResearchSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [latestInference, setLatestInference] =
    React.useState<SegmentationInferenceResponse | null>(null);
  const [latestFilename, setLatestFilename] = React.useState<string | null>(
    null
  );

  const setLatestResult = React.useCallback(
    (
      result: SegmentationInferenceResponse | null,
      filename: string | null = null
    ) => {
      setLatestInference(result);
      setLatestFilename(filename);
    },
    []
  );

  return (
    <ResearchSessionContext.Provider
      value={{ latestInference, latestFilename, setLatestResult }}
    >
      {children}
    </ResearchSessionContext.Provider>
  );
}

export function useResearchSession() {
  return React.useContext(ResearchSessionContext);
}
