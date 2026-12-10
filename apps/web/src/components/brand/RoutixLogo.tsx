"use client";

import React, { useId } from "react";
import { cn } from "@/lib/utils";

interface RoutixLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<RoutixLogoProps["size"]>, string> = {
  sm: "h-9 w-9",
  md: "h-11 w-11",
  lg: "h-14 w-14",
};

export function RoutixLogo({
  size = "sm",
  showWordmark = true,
  subtitle = "Planeación de rutas y auditoría",
  className,
}: RoutixLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `routix-bg-${uid}`;
  const glossId = `routix-gloss-${uid}`;
  const mistId = `routix-mist-${uid}`;
  const mintId = `routix-mint-${uid}`;
  const azureId = `routix-azure-${uid}`;
  const shadowId = `routix-shadow-${uid}`;

  return (
    <div className={cn("inline-flex shrink-0 items-center gap-2.5", className)}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn(SIZE_CLASSES[size], "shrink-0 drop-shadow-sm")}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgId} x1="32" y1="2" x2="32" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#EEF3F8" />
          </linearGradient>
          <linearGradient id={glossId} x1="32" y1="3" x2="32" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={mistId} x1="22" y1="12" x2="42" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C9D7E4" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#9FB3C7" stopOpacity="0.72" />
          </linearGradient>
          <linearGradient id={mintId} x1="20" y1="20" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#16E299" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#00B876" stopOpacity="0.88" />
          </linearGradient>
          <linearGradient id={azureId} x1="20" y1="26" x2="44" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#28AEFF" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#007AFF" stopOpacity="0.95" />
          </linearGradient>
          <filter id={shadowId} x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#0F172A" floodOpacity="0.10" />
          </filter>
        </defs>

        {/* Apple Squircle Container */}
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="16"
          fill={`url(#${bgId})`}
          stroke="rgba(181, 198, 214, 0.55)"
          strokeWidth="1.2"
        />

        {/* Specular Top Sheen */}
        <rect x="4" y="3.5" width="56" height="24" rx="14" fill={`url(#${glossId})`} />

        {/* 3 Stacked Translucent Liquid Glass Circles */}
        <g filter={`url(#${shadowId})`}>
          {/* Capa 1: Silver Mist (Auditoría / Visión) */}
          <circle cx="32" cy="22.5" r="10.2" fill={`url(#${mistId})`} />
          {/* Capa 2: Mint Emerald (Triángulo No Negociable) */}
          <circle cx="32" cy="30.5" r="11.8" fill={`url(#${mintId})`} />
          {/* Capa 3: Apple Azure (Ruta y FleetPredict IA) */}
          <circle
            cx="32"
            cy="39.5"
            r="13.2"
            fill={`url(#${azureId})`}
            stroke="rgba(255, 255, 255, 0.45)"
            strokeWidth="0.9"
          />
        </g>
      </svg>

      {showWordmark && (
        <span className="min-w-0 leading-tight">
          <span className="block font-display text-sm font-semibold tracking-tight text-traxion-ink">
            Routix
          </span>
          {subtitle && (
            <span className="hidden truncate text-[11px] font-medium text-traxion-muted sm:block">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
