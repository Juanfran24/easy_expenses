import React from "react";
import { View, StyleSheet } from "react-native";
import { FlexBox } from "../FlexBox";
import { PieChart } from "react-native-gifted-charts";
import { FlexBetween } from "../FlexBox/FlexBetween";
import Typography from "../Typography";
import { transformToCurrency } from "@/src/utils";
import colors from "@/src/constants/colors";
import { MaterialIcons } from "@expo/vector-icons";

export interface PieChartDatum {
  value: number;
  type: string;
  mount: number | string;
  color: string;
  text?: string;
  shiftTextX?: number;
  shiftTextY?: number;
}

interface DonutChartHomeProps {
  data: PieChartDatum[];
}

const DonutChartHome = ({ data }: DonutChartHomeProps) => {
  // Verificar si se trata del caso especial de "Sin datos"
  const notData = data.length === 1 && data[0].type === "nodata";

  return (
    <>
      <FlexBox style={{ alignItems: "center", marginTop: 20 }}>
        {!notData ? (
          <PieChart
            donut
            showText={false}
            radius={100}
            data={data}
            font="Sora_Regular"
            innerCircleColor={colors.backgrounds.base}
            innerRadius={70}
            initialAngle={45}
          />
        ) : (
          <MaterialIcons
            name="announcement"
            size={50}
            color={colors.textsAndIcons.dark}
            style={{ marginTop: 20 }}
          />
        )}
      </FlexBox>
      <Legend data={data} />
    </>
  );
};

export default DonutChartHome;

const Legend = ({ data }: DonutChartHomeProps) => {
  // Verificar si se trata del caso especial de "Sin datos"
  const notData = data.length === 1 && data[0].type === "nodata";

  if (notData) {
    return (
      <FlexBox
        style={{
          flexDirection: "row",
          justifyContent: "center",
          marginTop: 10,
          width: "50%",
          minWidth: 200,
          alignItems: "center",
        }}
      >
        <Typography.P2.Regular
          styles={{
            color: colors.textsAndIcons.dark,
            textAlign: "center",
            letterSpacing: 1,
          }}
        >
          No registra transacciones este mes.
        </Typography.P2.Regular>
      </FlexBox>
    );
  }

  return (
    <FlexBox
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 20,
        width: "100%",
      }}
    >
      <FlexBox style={{ gap: 10, flex: 1 }}>
        {data.map((item, index) => (
          <FlexBetween key={index}>
            <View
              style={{ flexDirection: "row", gap: 10, alignItems: "center" }}
            >
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 50,
                  backgroundColor: item.color,
                }}
              />
              <Typography.H6.Regular styles={{ letterSpacing: 1 }}>
                {item.type === "income"
                  ? "Ingresos"
                  : item.type === "expense"
                  ? "Gastos"
                  : item.type}
              </Typography.H6.Regular>
            </View>
            <Typography.H6.SemiBold
              styles={{
                color:
                  item.type === "expense" ? colors.error.main : colors.success,
              }}
            >
              {`${transformToCurrency(String(item.mount))}`}
            </Typography.H6.SemiBold>
          </FlexBetween>
        ))}
      </FlexBox>
    </FlexBox>
  );
};
