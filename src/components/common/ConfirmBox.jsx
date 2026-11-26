import { Button } from "./Button";
import { useI18n } from "../../i18n";

// In-app confirm dialog (replaces window.confirm, follows RTL/Urdu automatically)
export function ConfirmBox({ message, confirmLabel, onConfirm, close }) {
  const { t } = useI18n();
  return (
    <>
      <p className="pe-6 text-sm text-slate-700">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button v="g" onClick={close}>
          {t("common.cancel")}
        </Button>
        <Button
          onClick={() => {
            close();
            onConfirm();
          }}
        >
          {confirmLabel || t("common.save")}
        </Button>
      </div>
    </>
  );
}
