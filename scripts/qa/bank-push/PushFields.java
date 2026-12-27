package qa.easyexpenses.bankpush;

import java.util.Locale;
import java.util.regex.Pattern;

final class PushFields {
    private static final Pattern COP = Pattern.compile("\\bCOP\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern DIGIT = Pattern.compile("\\d");

    static String source(String packageName, boolean emulator) {
        return switch (packageName) {
            case "co.com.bancolombia.personas.superapp" -> "Bancolombia";
            case "com.nu.production" -> "Nu";
            case "com.nequi.MobileApp" -> "Nequi";
            case "com.android.shell" -> emulator ? "Control" : null;
            default -> null;
        };
    }

    static boolean eligible(String source, boolean summary, boolean active) {
        return active && source != null && !summary;
    }

    static String describe(CharSequence title, CharSequence text, CharSequence expanded) {
        String sample = bounded(title) + "\n" + bounded(text) + "\n" + bounded(expanded);
        String normalized = sample.toLowerCase(Locale.ROOT);
        return "title=" + present(title) + " text=" + present(text) + " expanded=" + present(expanded)
            + " digits=" + DIGIT.matcher(sample).find() + " cop=" + COP.matcher(sample).find()
            + " currencySymbol=" + sample.contains("$")
            + " ellipsis=" + (sample.contains("…") || sample.contains("..."))
            + " hidden=" + (normalized.contains("sensitive notification content hidden")
                || normalized.contains("contenido confidencial de notificaciones"));
    }

    private static boolean present(CharSequence value) {
        return !bounded(value).isBlank();
    }

    private static String bounded(CharSequence value) {
        return value == null ? "" : value.subSequence(0, Math.min(value.length(), 4096)).toString();
    }
}
