import { useMemo, useCallback } from "react";
import {
  listAnchors,
  type AnchorEntry,
  type ListAnchorsFilter,
} from "@nairaramp/core";

export type SupportedSep = AnchorEntry["seps"][number];

export interface UseAnchorsOptions extends ListAnchorsFilter {
  /** Filter to anchors that support this Stellar asset code (e.g. "USDC", "SRT"). */
  assetCode?: string;
  /** Filter to anchors that advertise this Stellar Ecosystem Proposal (e.g. "sep24", "sep38"). */
  sep?: SupportedSep;
}

export interface UseAnchorsResult {
  anchors: AnchorEntry[];
  getAnchorById: (id: string) => AnchorEntry | undefined;
}

/**
 * Discovers registered Stellar anchors from `@nairaramp/core`, optionally filtered
 * by network, ISO country code, supported asset code, and supported SEP protocol.
 */
export function useAnchors(options: UseAnchorsOptions = {}): UseAnchorsResult {
  const { network, country, assetCode, sep } = options;

  const anchors = useMemo(() => {
    const coreFilter: ListAnchorsFilter | undefined =
      network !== undefined || country !== undefined
        ? {
            ...(network !== undefined ? { network } : {}),
            ...(country !== undefined ? { country } : {}),
          }
        : undefined;

    const baseAnchors = listAnchors(coreFilter);

    return baseAnchors.filter((anchor) => {
      if (
        assetCode !== undefined &&
        !anchor.assets.some(
          (asset) => asset.code.toUpperCase() === assetCode.toUpperCase()
        )
      ) {
        return false;
      }
      if (sep !== undefined && !anchor.seps.includes(sep)) {
        return false;
      }
      return true;
    });
  }, [network, country, assetCode, sep]);

  const getAnchorById = useCallback(
    (id: string): AnchorEntry | undefined =>
      anchors.find((anchor) => anchor.id === id),
    [anchors]
  );

  return { anchors, getAnchorById };
}
