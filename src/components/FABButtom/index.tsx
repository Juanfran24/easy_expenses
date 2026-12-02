import colors from "@/src/constants/colors";
import { MaterialIcons } from "@expo/vector-icons";
import { useState } from "react";
import { View, StyleSheet, TouchableOpacity, Modal } from "react-native";
import Typography from "../Typography";
import Divider from "../Divider";
import { Navigation } from "@/src/utils";
import { useDataVersion } from "@/src/features/migration/hooks/useDataVersion";

// S-05.8a (plan §12.3 paso 8): traduce el tipo v1 ("ingreso"/"gasto") al
// tipo v2 (FinanceTransaction.type) solo para el destino de navegación del
// FAB — el diálogo sigue mostrando las mismas dos opciones de siempre
// (nunca "transferencia": eso es alcance de U-05.x, no de este cutover).
const V1_TO_V2_TYPE = { ingreso: "income", gasto: "expense" } as const;

const SpeedFabView = () => {
  const [showSpeedDial, setSpeedDial] = useState(false);
  const openSpeedDial = () => setSpeedDial(!showSpeedDial);
  const navigation = Navigation();
  const { dataVersion } = useDataVersion();

  const handleNewTransaction = (type: "ingreso" | "gasto") => {
    if (dataVersion === "v2") {
      navigation.navigate("CreateTransactionV2", { type: V1_TO_V2_TYPE[type] });
    } else {
      navigation.navigate("CreateAndEditTransactions", { type });
    }
    // Close the speed dial after selecting an option
    setSpeedDial(false);
  };

  const handleNewTransfer = () => {
    navigation.navigate("CreateTransactionV2", { type: "transfer" });
    setSpeedDial(false);
  };

  return (
    <View style={styles.container}>
      <Modal
        transparent
        visible={showSpeedDial}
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
              onPress={() => handleNewTransaction("ingreso")}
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
              onPress={() => handleNewTransaction("gasto")}
              accessibilityLabel="Registrar gasto"
            >
              <Typography.H6.Regular>Registrar gasto</Typography.H6.Regular>
              <MaterialIcons
                name="arrow-downward"
                size={24}
                color={colors.textsAndIcons.main}
              />
            </TouchableOpacity>
            {dataVersion === "v2" ? (
              <>
                <Divider style={{ marginHorizontal: 0, marginVertical: 18, width: 181 }} />
                <TouchableOpacity
                  style={styles.fabItem}
                  onPress={handleNewTransfer}
                  accessibilityLabel="Transferir"
                >
                  <Typography.H6.Regular>Transferir</Typography.H6.Regular>
                  <MaterialIcons
                    name="swap-horiz"
                    size={24}
                    color={colors.textsAndIcons.main}
                  />
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </TouchableOpacity>
      </Modal>
      <FabButton onPress={openSpeedDial} showSpeedDial={showSpeedDial} />
    </View>
  );
};

interface FabButtonProps {
  onPress: () => void;
  showSpeedDial: boolean;
}

const FabButton = ({ onPress, showSpeedDial }: FabButtonProps) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.fabButton, styles.shadow]}
      accessibilityLabel={showSpeedDial ? "Cerrar acciones" : "Agregar movimiento"}
    >
      {!showSpeedDial ? (
        <MaterialIcons
          name="add"
          size={30}
          color={colors.textsAndIcons.onColor}
        />
      ) : (
        <MaterialIcons
          name="close"
          size={24}
          color={colors.textsAndIcons.onColor}
        />
      )}
    </TouchableOpacity>
  );
};
export default SpeedFabView;

const styles = StyleSheet.create({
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
    backgroundColor: colors.primary.main,
  },
  shadow: {
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  text: {
    fontSize: 23,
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
