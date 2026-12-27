import React from "react";
import { useDataVersion } from "@/src/features/migration/hooks/useDataVersion";
import ReportsV1 from "./index";
import ReportsV2 from "./ReportsV2";

const ReportsGate = () => {
  const { dataVersion } = useDataVersion();
  return dataVersion === "v2" ? <ReportsV2 /> : <ReportsV1 />;
};

export default ReportsGate;
