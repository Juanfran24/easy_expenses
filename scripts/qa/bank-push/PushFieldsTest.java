package qa.easyexpenses.bankpush;

public class PushFieldsTest {
    public static void main(String[] args) {
        check("Bancolombia".equals(PushFields.source("co.com.bancolombia.personas.superapp", false)));
        check("Nu".equals(PushFields.source("com.nu.production", false)));
        check("Nequi".equals(PushFields.source("com.nequi.MobileApp", false)));
        check(PushFields.source("com.google.android.apps.messaging", true) == null);
        check(PushFields.source("com.android.shell", false) == null);
        check("Control".equals(PushFields.source("com.android.shell", true)));
        check(!PushFields.eligible(null, false, true));
        check(!PushFields.eligible("Nequi", true, true));
        check(!PushFields.eligible("Nequi", false, false));
        check(PushFields.eligible("Nequi", false, true));

        String present = PushFields.describe("Compraste", "COP 4.000 en TIENDA FICTICIA", null);
        check(present.contains("title=true text=true expanded=false"));
        check(present.contains("digits=true cop=true currencySymbol=false"));
        check(!present.contains("4.000") && !present.contains("FICTICIA") && !present.contains("Compraste"));
        check(PushFields.describe(null, "Sensitive notification content hidden", null).contains("hidden=true"));
        check(PushFields.describe(null, "Recibiste…", "$4.000").contains("ellipsis=true"));
        check(PushFields.describe(null, "Recibiste…", "$4.000").contains("currencySymbol=true"));
        check(PushFields.describe(null, null, null).contains("title=false text=false expanded=false digits=false"));
        System.out.println("PushFields checks passed");
    }

    private static void check(boolean condition) {
        if (!condition) throw new AssertionError();
    }
}
