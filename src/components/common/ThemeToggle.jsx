import { Monitor, Moon, Sun } from "lucide-react";
import { useI18n } from "../../i18n";
import { useTheme } from "../../hooks/useTheme";

const NEXT = { light: "dark", dark: "system", system: "light" };
const ICON = { light: Sun, dark: Moon, system: Monitor };

export function ThemeToggle() {
  const { t } = useI18n();
  const [mode, setMode] = useTheme();
  const Icon = ICON[mode];
  return (
    <button
      type="button"
      onClick={() => setMode(NEXT[mode])}
      aria-label={t(`theme.${mode}`)}
      title={t(`theme.${mode}`)}
      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10 text-emerald-100 hover:bg-white/20"
    >
      <Icon size={16} />
    </button>
  );
}