import { Download, Upload } from "lucide-react";
import { Button } from "../../components/common/Button";
import { Card } from "../../components/common/Card";
import { ConfirmBox } from "../../components/common/ConfirmBox";
import { useApp } from "../../context/AppContext";
import { useI18n } from "../../i18n";
import { download } from "../../utils/csvUtils";
import { makeBackup, readBackup } from "../../utils/dbSchema";
import { today } from "../../utils/formatting";

export function BackupRestore({ db, setDb, toast }) {
  const { t } = useI18n();
  const { open, close, sync } = useApp();
  const restore = async (file) => {
    try {
      const next = await readBackup(await file.text()); // checks structure + checksum, upgrades old files
      open(
        <ConfirmBox
          message={t("backup.confirm")}
          confirmLabel={t("backup.restore")}
          close={close}
          onConfirm={() => {
            setDb(next);
            toast(t("backup.restored"));
            sync?.fullResync(); // merge the restored data with the server
          }}
        />,
      );
    } catch {
      toast(t("backup.invalid"));
    }
  };
  return (
    <Card className="mt-5">
      <h2 className="font-semibold">{t("backup.title")}</h2>
      <p className="mb-3 mt-1 text-sm text-slate-500">{t("backup.note")}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={async () =>
            download(`khata-backup-${today()}.json`, await makeBackup(db), "application/json")
          }
        >
          <Download size={16} />
          {t("backup.make")}
        </Button>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-surface px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <Upload size={16} />
          {t("backup.restore")}
          <input
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files[0];
              e.target.value = "";
              if (f) restore(f);
            }}
          />
        </label>
      </div>
    </Card>
  );
}
