import React from "react";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { spacing } from "@/src/shared/theme/spacing";
import { SpaceHeader } from "../SpaceHeader";

type SpaceScreenProps = Omit<React.ComponentProps<typeof ScreenScaffold>, "header" | "horizontalPadding" | "topInset">;

/** Tab v2 shell: one safe area and gutter, regardless of how the body scrolls. */
export function SpaceScreen(props: SpaceScreenProps) {
  return <ScreenScaffold {...props} header={<SpaceHeader />} horizontalPadding={spacing[16]} />;
}
