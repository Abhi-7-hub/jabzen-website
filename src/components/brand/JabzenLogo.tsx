"use client";

import React from "react";

interface JabzenLogoProps {
  size?: number;
  showWordmark?: boolean;
  showTagline?: boolean;
  animated?: boolean;
  className?: string;
}

export function JabzenLogo({
  size = 36,
  showWordmark = true,
  showTagline = false,
  className = "",
}: JabzenLogoProps) {
  return (
    <span role="img" aria-label={showTagline ? "jabzen digital twin." : "jabzen"}
      className={`inline-flex items-center gap-2 align-middle ${className}`}>
      <span style={{ width: size, height: size, background: "center/contain no-repeat url(/brand/favicon.svg)" }} />
      {showWordmark && (
        <span style={{ width: size * 2.8, height: size, background: "center/contain no-repeat url(/brand/wordmark.svg)" }} />
      )}
    </span>
  );
}
