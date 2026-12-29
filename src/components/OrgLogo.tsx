"use client";

import React, { useState } from "react";
import { getOrgInitials } from "@/lib/utils";
import { getOptimizedImageUrl } from "@/lib/cloudinary";

interface OrgLogoProps {
  orgName: string;
  logoUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
}

const WIDTHS = { xs: 40, sm: 64, md: 96, lg: 240, xl: 560 };

/** Most organisers supply light marks made for dark backgrounds, so every logo sits on the same dark tile. */
export const OrgLogo: React.FC<OrgLogoProps> = ({ orgName, logoUrl, size = "md" }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return (
    <span className={`ec-org ec-org--${size}`} aria-hidden="true">
      {logoUrl && failedUrl !== logoUrl
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={getOptimizedImageUrl(logoUrl, { width: WIDTHS[size], crop: "fit" })} alt="" decoding="async" onError={() => setFailedUrl(logoUrl)} />
        : getOrgInitials(orgName)}
    </span>
  );
};
