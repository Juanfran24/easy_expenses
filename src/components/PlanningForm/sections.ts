export const planSections = {
  bills: {
    title: "Pagos programados",
    action: "Crear pago programado",
    add: "Nuevo pago",
    caption: "Anticipa",
    description: "Ten a la vista lo que viene por pagar.",
    icon: "event-available",
    route: "CreateBillV2",
  },
  budgets: {
    title: "Presupuestos",
    action: "Crear presupuesto",
    add: "Nuevo presupuesto",
    caption: "Pon un límite",
    description: "Decide cuánto gastar este mes.",
    icon: "tune",
    route: "CreateBudget",
  },
  goals: {
    title: "Metas de ahorro",
    action: "Crear meta",
    add: "Nueva meta",
    caption: "Ahorra",
    description: "Avanza hacia algo que te importa.",
    icon: "flag",
    route: "CreateGoal",
  },
} as const;

export type PlanSection = keyof typeof planSections;
export const planSectionOrder: readonly PlanSection[] = ["bills", "budgets", "goals"];
