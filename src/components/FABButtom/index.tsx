import colors from "@/src/constants/colors";
import { darkTheme } from "@/src/shared/theme/semantic";
import { MaterialIcons } from "@expo/vector-icons";
import { useState } from "react";
import { View, StyleSheet, TouchableOpacity, Modal, Pressable } from "react-native";
import { BottomSheet } from "../BottomSheet";
import Typography from "../Typography";
import Divider from "../Divider";
import { Navigation } from "@/src/utils";
import type { TransactionType } from "@/src/models/FinanceTransaction";

const SpeedFabView = ({ extended = false, docked = false }: { extended?: boolean; docked?: boolean }) => {
  const [showSpeedDial, setSpeedDial] = useState(false);
  const openSpeedDial = () => setSpeedDial(!showSpeedDial);
  const navigation = Navigation();
  const handleNewTransaction = (type: TransactionType) => {
    navigation.navigate("CreateTransactionV2", { type });
    setSpeedDial(false);
  };

  return (
    <View style={docked ? styles.docked : styles.container}>
      <Modal
        transparent
        visible={showSpeedDial && !extended}
        animationType="fade"
        onRequestClose={openSpeedDial}
      >
        <TouchableOpacity
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.3)",
            justifyContent: "flex-end",
          }}
          onPressOut={openSpeedDial}
        >
          <View style={styles.speedView}>
            <TouchableOpacity
              style={styles.fabItem}
              onPress={() => handleNewTransaction("income")}
              accessibilityLabel="Registrar ingreso"
            >
              <Typography.H6.Regular>Registrar ingreso</Typography.H6.Regular>
              <MaterialIcons
                name="arrow-upward"
                size={24}
                color={colors.textsAndIcons.main}
              />
            </TouchableOpacity>
            <Divider
              style={{ marginHorizontal: 0, marginVertical: 18, width: 181 }}
            />
            <TouchableOpacity
              style={{ ...styles.fabItem, marginLeft: 10 }}
              onPress={() => handleNewTransaction("expense")}
              accessibilityLabel="Registrar gasto"
            >
              <Typography.H6.Regular>Registrar gasto</Typography.H6.Regular>
              <MaterialIcons
                name="arrow-downward"
                size={24}
                color={colors.textsAndIcons.main}
              />
            </TouchableOpacity>
            <Divider style={{ marginHorizontal: 0, marginVertical: 18, width: 181 }} />
            <TouchableOpacity
              style={styles.fabItem}
              onPress={() => handleNewTransaction("transfer")}
              accessibilityLabel="Transferir"
            >
              <Typography.H6.Regular>Transferir</Typography.H6.Regular>
              <MaterialIcons
                name="swap-horiz"
                size={24}
                color={colors.textsAndIcons.main}
              />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
      {extended ? (
        <BottomSheet visible={showSpeedDial} onClose={() => setSpeedDial(false)} title="Registrar movimiento">
          {([
            { label: "Gasto", description: "Dinero que sale de una cuenta", icon: "north-east", type: "expense" },
            { label: "Ingreso", description: "Dinero que recibes en una cuenta", icon: "south-west", type: "income" },
            { label: "Transferencia", description: "Mover dinero entre tus cuentas", icon: "swap-horiz", type: "transfer" },
          ] as const).map((option) => (
            <Pressable key={option.label} accessibilityRole="button" accessibilityLabel={`Registrar ${option.label.toLowerCase()}`} onPress={() => handleNewTransaction(option.type)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 16, padding: 20, minHeight: 72, opacity: pressed ? 0.7 : 1 })}>
              <MaterialIcons name={option.icon} size={24} color={darkTheme.colors.brandPrimary} importantForAccessibility="no" />
              <View style={{ flex: 1, gap: 4 }}>
                <Typography.LabelLarge styles={{ color: darkTheme.colors.textPrimary }}>{option.label}</Typography.LabelLarge>
                <Typography.Caption styles={{ color: darkTheme.colors.textSecondary }}>{option.description}</Typography.Caption>
              </View>
            </Pressable>
          ))}
        </BottomSheet>
      ) : null}
      <FabButton onPress={openSpeedDial} showSpeedDial={showSpeedDial} extended={extended} />
    </View>
  );
};

interface FabButtonProps {
  onPress: () => void;
  showSpeedDial: boolean;
  extended?: boolean;
}

const FabButton = ({ onPress, showSpeedDial, extended }: FabButtonProps) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.fabButton, styles.shadow, extended && { width: undefined, paddingHorizontal: 20, flexDirection: "row", gap: 8 }]}
      accessibilityRole="button"
      accessibilityState={{ expanded: showSpeedDial }}
      accessibilityLabel={showSpeedDial ? "Cerrar acciones" : "Agregar movimiento"}
    >
      {!showSpeedDial ? (
        <MaterialIcons
          name="add"
          size={30}
          color={darkTheme.colors.textInverse}
        />
      ) : (
        <MaterialIcons
          name="close"
          size={24}
          color={darkTheme.colors.textInverse}
        />
      )}
      {extended ? <Typography.LabelMedium styles={{ color: darkTheme.colors.textInverse }}>{showSpeedDial ? "Cerrar" : "Registrar"}</Typography.LabelMedium> : null}
    </TouchableOpacity>
  );
};
export default SpeedFabView;

const styles = StyleSheet.create({
  docked: {
    alignItems: "flex-end",
  },
  container: {
    position: "absolute",
    right: 20,
    bottom: 95,
    alignItems: "flex-end",
  },
  fabButton: {
    width: 56,
    height: 56,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 100,
    backgroundColor: darkTheme.colors.brandPrimary,
  },
  shadow: {
    shadowColor: darkTheme.colors.surfaceBase,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  text: {
    fontSize: 20,
    textAlign: "center",
  },
  speedView: {
    paddingVertical: 8,
    alignSelf: "flex-end",
    marginRight: 26,
    marginBottom: 160,
    alignItems: "center",
  },
  fabItem: {
    flexDirection: "row",
    gap: 10,
  },
});
