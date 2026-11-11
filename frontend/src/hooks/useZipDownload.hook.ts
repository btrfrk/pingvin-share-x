import { useEffect, useState } from "react";
import shareService from "../services/share.service";
import toast from "../utils/toast.util";
import useTranslate from "./useTranslate.hook";

// The zip of a multi-file share is created after upload; poll until it is
// ready.
const useZipDownload = (shareId: string, recipientId?: string) => {
  const [isZipReady, setIsZipReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const t = useTranslate();

  const downloadAll = async () => {
    if (!isZipReady) {
      toast.error(t("share.notify.download-all-preparing"));
      return;
    }
    setIsLoading(true);
    await shareService
      .downloadFile(shareId, "zip", recipientId)
      .then(() => setIsLoading(false));
  };

  useEffect(() => {
    shareService
      .getMetaData(shareId)
      .then((share) => setIsZipReady(share.isZipReady))
      .catch(() => {});

    const timer = setInterval(() => {
      shareService
        .getMetaData(shareId)
        .then((share) => {
          setIsZipReady(share.isZipReady);
          if (share.isZipReady) clearInterval(timer);
        })
        .catch(() => clearInterval(timer));
    }, 5000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  return { isLoading, downloadAll };
};

export default useZipDownload;
