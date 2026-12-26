import React, { useState, useEffect, useRef } from "react";
import { AppButton } from "@/src/components/AppButton";
import { AppDateField } from "@/src/components/Inputs/AppDateField";
import AppSelect from "@/src/components/Inputs/AppSelect";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import MultiSelectWithChips from "@/src/components/MultiSelect";
import Typography from "@/src/components/Typography";
import colors from "@/src/constants/colors";
import {
  transformToCurrency,
  currencyStringToNumber,
  Navigation,
  selectableCategories,
} from "@/src/utils";
import { createPayment, updatePayment, deletePayment } from "@/src/services/payments";
import {
  ScrollView,
  StyleSheet,
  View,
  RefreshControl,
} from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { useStore } from "@/src/store";
import { useCategories } from "@/src/features/categories";
import { FlexBox } from "@/src/components/FlexBox";
import PaymentCard from "@/src/components/PaymentCard";
import { Payment } from "@/src/models/Payment";
import { Formik, FormikHelpers, FormikProps } from "formik";
import * as Yup from "yup";

interface PaymentFormValues {
  paymentName: string;
  valuePayment: string;
  expirationDate: Date;
  paymentSources: string[];
  paymentCategories: string[];
  alertDaysBefore: string | null;
}

const Payments = () => {
  const navigation = Navigation();
  const [isEditing, setIsEditing] = useState(false);
  const [currentPaymentId, setCurrentPaymentId] = useState<string | undefined>(
    undefined
  );
  const [refreshing, setRefreshing] = useState(false);
  const { data: categories = [], refetch: refetchCategories } = useCategories();
  const payments = useStore((state) => state.payments);
  const store = useStore((state) => state);
  const formikRef = useRef<FormikProps<PaymentFormValues>>(null);

  const handleSavePayment = async (
    values: PaymentFormValues,
    formikHelpers: FormikHelpers<PaymentFormValues>
  ) => {
    try {
      // S-02.5: `isPaid`/`paidDate` ya no forman parte de los datos
      // comunes. Antes se fijaban a false/null también al EDITAR, así que
      // guardar un cambio de nombre/monto en un pago ya pagado lo reabría.
      // Al editar no se tocan (preservan lo que ya haya en Firestore); solo
      // un pago nuevo arranca explícitamente sin pagar.
      const paymentData = {
        name: values.paymentName,
        amount: currencyStringToNumber(values.valuePayment),
        expirationDate: values.expirationDate,
        paymentSources: values.paymentSources,
        categories: values.paymentCategories,
        alertDaysBefore: values.alertDaysBefore
          ? parseInt(values.alertDaysBefore)
          : null,
      };

      const store = useStore.getState();

      if (isEditing && currentPaymentId) {
        // Actualizar pago existente
        const updatedPayment = await updatePayment(currentPaymentId, paymentData);

        // Actualizar la lista de pagos en el store
        const updatedPayments = store.payments.map((p) =>
          p.id === currentPaymentId ? { ...p, ...updatedPayment } : p
        );
        store.setPayments(updatedPayments);

        AppDialog.alert("Éxito", "Pago actualizado correctamente");
      } else {
        // Crear nuevo pago
        const newPayment = await createPayment({
          ...paymentData,
          isPaid: false,
          paidDate: null,
        });
        store.setPayments([...store.payments, newPayment]);

        AppDialog.alert("Éxito", "Pago agregado correctamente");
      }

      // Limpiar formulario
      formikHelpers.resetForm();
      setIsEditing(false);
      setCurrentPaymentId(undefined);

      // Navegación de regreso
      navigation.navigate("Home", { screen: "Plan" });
    } catch (error) {
      console.error("Error al guardar el pago:", error);
      AppDialog.alert("Error", "No se pudo guardar el pago");
    }
  };

  const handleEditPayment = (payment: Payment) => {
    // Configurar el modo de edición
    setIsEditing(true);
    setCurrentPaymentId(payment.id);

    // Usar Formik para llenar los valores del formulario
    formikRef.current?.setFieldValue("paymentName", payment.name);
    formikRef.current?.setFieldValue(
      "valuePayment",
      transformToCurrency(payment.amount.toString())
    );
    formikRef.current?.setFieldValue(
      "expirationDate",
      new Date(payment.expirationDate)
    );
    formikRef.current?.setFieldValue("paymentSources", payment.paymentSources);
    formikRef.current?.setFieldValue("paymentCategories", payment.categories);
    formikRef.current?.setFieldValue(
      "alertDaysBefore",
      payment.alertDaysBefore ? payment.alertDaysBefore.toString() : null
    );
  };

  // S-02.5: el borrado ya existía en el servicio y en PaymentCard, pero
  // `Payments` nunca le pasaba `onDelete` — acción muerta (plan §6.2).
  const handleDeletePayment = (payment: Payment) => {
    AppDialog.alert(
      "Eliminar pago",
      `¿Eliminar "${payment.name}"? Esta acción no se puede deshacer.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await deletePayment(payment.id!);
              const store = useStore.getState();
              store.setPayments(store.payments.filter((p) => p.id !== payment.id));
            } catch (error) {
              console.error("Error al eliminar el pago:", error);
              AppDialog.alert("Error", "No se pudo eliminar el pago");
            }
          },
        },
      ]
    );
  };

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      formikRef.current?.resetForm(); // Reiniciar el formulario al regresar a esta pantalla
    });

    return unsubscribe;
  }, [navigation]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refetchCategories();
    await store.loadPayments();
    await store.loadTransactions();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 110 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[colors.primary.medium]}
          progressBackgroundColor={colors.backgrounds.medium}
        />
      }
    >
      <Typography.H5.SemiBold>Pagos no recurrentes</Typography.H5.SemiBold>
      <Formik<PaymentFormValues>
        innerRef={formikRef}
        initialValues={{
          paymentName: "",
          valuePayment: "",
          expirationDate: new Date(),
          paymentSources: [],
          paymentCategories: [],
          alertDaysBefore: null,
        }}
        validationSchema={Yup.object().shape({
          paymentName: Yup.string().required("Campo requerido"),
          valuePayment: Yup.string().required("Campo requerido"),
          expirationDate: Yup.date().required("Campo requerido"),
          paymentSources: Yup.array().min(
            1,
            "Selecciona al menos una fuente de pago"
          ),
          paymentCategories: Yup.array().min(
            1,
            "Selecciona al menos una categoría"
          ),
          alertDaysBefore: Yup.string().required("Selecciona una opción"),
        })}
        onSubmit={(values, formikHelpers) => {
          handleSavePayment(values, formikHelpers);
        }}
      >
        {({
          handleChange,
          handleBlur,
          handleSubmit,
          values,
          errors,
          touched,
          setFieldValue,
        }) => (
          <>
            <View style={styles.formContainer}>
              <MultiSelectWithChips
                label="Fuente de pago"
                options={selectableCategories(
                  categories,
                  "Ingreso",
                  values.paymentSources
                ).map((category) => ({
                  label: category.name,
                  value: category.id || category.name.toLowerCase(),
                }))}
                selectedValues={values.paymentSources}
                onSelectionChange={(selected) =>
                  setFieldValue("paymentSources", selected)
                }
                error={touched.paymentSources && !!errors.paymentSources}
                helperText={
                  touched.paymentSources &&
                  typeof errors.paymentSources === "string"
                    ? errors.paymentSources
                    : undefined
                }
              />
              <MultiSelectWithChips
                label="Categoría"
                options={selectableCategories(
                  categories,
                  "Gasto",
                  values.paymentCategories
                ).map((category) => ({
                  label: category.name,
                  value: category.id || category.name.toLowerCase(),
                }))}
                selectedValues={values.paymentCategories}
                onSelectionChange={(selected) =>
                  setFieldValue("paymentCategories", selected)
                }
                error={touched.paymentCategories && !!errors.paymentCategories}
                helperText={
                  touched.paymentCategories &&
                  typeof errors.paymentCategories === "string"
                    ? errors.paymentCategories
                    : undefined
                }
              />
              <AppTextInput
                label="Nombre del pago"
                placeholder="Ingresa el nombre del pago"
                onChangeText={handleChange("paymentName")}
                onBlur={handleBlur("paymentName")}
                value={values.paymentName}
                error={touched.paymentName && !!errors.paymentName}
                helperText={
                  touched.paymentName && typeof errors.paymentName === "string"
                    ? errors.paymentName
                    : undefined
                }
              />
              <AppTextInput
                label="Valor a pagar"
                placeholder="Ejemplo: 100.000"
                value={values.valuePayment}
                type="number"
                onChangeText={(text) => {
                  const digitsOnly = text.replace(/\D/g, "");
                  handleChange("valuePayment")(transformToCurrency(digitsOnly));
                }}
                onBlur={handleBlur("valuePayment")}
                error={touched.valuePayment && !!errors.valuePayment}
                helperText={
                  touched.valuePayment &&
                  typeof errors.valuePayment === "string"
                    ? errors.valuePayment
                    : undefined
                }
              />
              <AppDateField
                label="Fecha de vencimiento"
                value={values.expirationDate}
                onChange={(date) => setFieldValue("expirationDate", date)}
              />
              <AppSelect
                label="Generar alerta"
                placeholder="Seleccionar"
                items={[
                  { label: "No generar alerta", value: "0" },
                  { label: "1 día antes de la fecha de pago", value: "1" },
                  { label: "3 días antes de la fecha de pago", value: "3" },
                  { label: "5 días antes de la fecha de pago", value: "5" },
                  { label: "10 días antes de la fecha de pago", value: "10" },
                ]}
                onValueChange={(value) =>
                  setFieldValue("alertDaysBefore", value)
                }
                value={values.alertDaysBefore}
                error={touched.alertDaysBefore && !!errors.alertDaysBefore}
                helperText={
                  touched.alertDaysBefore &&
                  typeof errors.alertDaysBefore === "string"
                    ? errors.alertDaysBefore
                    : undefined
                }
              />
            </View>

            <View style={{ marginTop: 24 }}>
              <FlexBox
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                {isEditing && (
                  <View>
                    <AppButton
                      variant="secondary"
                      title="Cancelar"
                      onPress={() => {
                        formikRef.current?.resetForm(); // Limpiar los campos del formulario
                        setIsEditing(false);
                        setCurrentPaymentId(undefined);
                      }}
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <AppButton
                    variant="primary"
                    title={isEditing ? "Actualizar pago" : "Agregar pago"}
                    onPress={() => handleSubmit()}
                  />
                </View>
              </FlexBox>
            </View>
          </>
        )}
      </Formik>

      <FlexBox style={styles.pymentsContainer}>
        <Typography.H5.SemiBold>Pagos registrados</Typography.H5.SemiBold>
        <FlexBox style={{ gap: 10, width: "100%" }}>
          {payments.length > 0 ? (
            payments.map((payment, index) => (
              <PaymentCard
                key={payment.id ?? index}
                payment={payment}
                onEdit={handleEditPayment}
                onDelete={() => handleDeletePayment(payment)}
              />
            ))
          ) : (
            <FlexBox
              style={{
                justifyContent: "center",
                marginTop: 10,
                width: "50%",
                minWidth: 200,
                alignItems: "center",
                alignSelf: "center",
              }}
            >
              <Typography.P2.Regular
                styles={{
                  textAlign: "center",
                  color: colors.textsAndIcons.dark,
                  letterSpacing: 1,
                }}
              >
                Agrega tu primer pago.
              </Typography.P2.Regular>
            </FlexBox>
          )}
        </FlexBox>
      </FlexBox>
    </ScrollView>
  );
};

export default Payments;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  formContainer: {
    gap: 20,
    marginTop: 24,
  },
  pymentsContainer: {
    width: "100%",
    backgroundColor: colors.backgrounds.medium,
    alignItems: "center",
    borderRadius: 10,
    paddingVertical: 16,
    marginTop: 32,
    gap: 18,
  },
});
