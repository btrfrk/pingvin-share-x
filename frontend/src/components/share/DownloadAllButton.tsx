import { Button } from "@mantine/core";
import { FormattedMessage } from "react-intl";
import useZipDownload from "../../hooks/useZipDownload.hook";

const DownloadAllButton = ({
  shareId,
  recipientId,
}: {
  shareId: string;
  recipientId?: string;
}) => {
  const { isLoading, downloadAll } = useZipDownload(shareId, recipientId);

  return (
    <Button
      variant="light"
      color="cyan"
      loading={isLoading}
      onClick={downloadAll}
    >
      <FormattedMessage id="share.button.download-all" />
    </Button>
  );
};

export default DownloadAllButton;
