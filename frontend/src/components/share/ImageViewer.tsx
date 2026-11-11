import {
  ActionIcon,
  Box,
  Button,
  Group,
  Stack,
  Text,
  createStyles,
  getDefaultZIndex,
} from "@mantine/core";
import {
  getHotkeyHandler,
  useScrollLock,
  useWindowEvent,
} from "@mantine/hooks";
import { useModals } from "@mantine/modals";
import { ReactNode, useMemo, useState } from "react";
import {
  TbDownload,
  TbEdit,
  TbLayoutList,
  TbPhotoOff,
  TbPlusMinus,
} from "react-icons/tb";
import { FormattedMessage } from "react-intl";
import useTranslate from "../../hooks/useTranslate.hook";
import shareService from "../../services/share.service";
import { FileMetaData } from "../../types/File.type";
import { Share } from "../../types/share.type";
import { buildFileTree, flattenFileTree, sortFileTree } from "../core/FileTree";
import { HoverTip } from "../core/HoverTip";

const useStyles = createStyles((theme) => ({
  root: {
    position: "fixed",
    inset: 0,
    // Above the page header and footer, below modals (password prompt, share
    // editing).
    zIndex: getDefaultZIndex("modal") - 1,
    backgroundColor: theme.colors.dark[9],
    color: theme.white,
  },
  stage: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: theme.spacing.md,
  },
  image: {
    maxWidth: "100%",
    maxHeight: "100%",
    objectFit: "contain",
    userSelect: "none",
    transition: "opacity 200ms ease",
  },
  bar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: theme.spacing.md,
    padding: `${theme.spacing.sm} ${theme.spacing.md} ${theme.spacing.xl}`,
    background: "linear-gradient(rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0))",
  },
  title: {
    minWidth: 0,
    textShadow: "0 1px 2px rgba(0, 0, 0, 0.6)",
  },
  button: {
    color: theme.white,
    "&:hover": { backgroundColor: "rgba(255, 255, 255, 0.12)" },
  },
}));

const sortForDisplay = (files: FileMetaData[]) => {
  const tree = buildFileTree(
    files,
    (file) => file.name,
    (file) => parseInt(file.size),
  );
  return flattenFileTree(
    sortFileTree(tree, { property: "name", direction: "asc" }),
  ).map((node) => files[node.index]);
};

const BarButton = ({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) => {
  const { classes } = useStyles();
  return (
    <HoverTip label={label}>
      <ActionIcon
        className={classes.button}
        variant="transparent"
        size="lg"
        aria-label={label}
        onClick={onClick}
      >
        {children}
      </ActionIcon>
    </HoverTip>
  );
};

const ImageViewer = ({
  share,
  recipientId,
  onShowFiles,
  onEditFiles,
  onEditShare,
}: {
  share: Share;
  recipientId?: string;
  onShowFiles: () => void;
  onEditFiles?: () => void;
  onEditShare?: () => void;
}) => {
  const { classes } = useStyles();
  const modals = useModals();
  const t = useTranslate();
  useScrollLock(true);

  const images = useMemo(() => sortForDisplay(share.files), [share.files]);
  const image = images[0];

  const [loadedId, setLoadedId] = useState<string>();
  const [failedId, setFailedId] = useState<string>();

  const download = () =>
    shareService.downloadFile(share.id, image.id, recipientId);

  const handleHotkey = getHotkeyHandler([
    ["Escape", onShowFiles],
    ["D", download],
  ]);

  // Capture phase: an open modal closes itself on Escape in a bubbling
  // handler, after which the modal state no longer shows it as open.
  useWindowEvent(
    "keydown",
    (event) => {
      const target = event.target as HTMLElement;
      if (
        modals.modals.length > 0 ||
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      )
        return;
      handleHotkey(event);
    },
    { capture: true },
  );

  return (
    <Box className={classes.root}>
      <Box className={classes.stage}>
        {failedId === image.id ? (
          <Stack align="center" spacing="sm">
            <TbPhotoOff size={48} />
            <Text weight={500}>{image.name}</Text>
            <Text size="sm" color="dimmed">
              <FormattedMessage id="share.viewer.image-error" />
            </Text>
            <Group spacing="xs">
              <Button leftIcon={<TbDownload />} onClick={download}>
                <FormattedMessage id="common.button.download" />
              </Button>
              <Button variant="default" onClick={onShowFiles}>
                <FormattedMessage id="share.viewer.show-files" />
              </Button>
            </Group>
          </Stack>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={image.id}
            className={classes.image}
            style={{ opacity: loadedId === image.id ? 1 : 0 }}
            src={`/api/shares/${share.id}/files/${image.id}?download=false`}
            alt={image.name}
            onLoad={() => setLoadedId(image.id)}
            onError={() => setFailedId(image.id)}
          />
        )}
      </Box>

      <Box className={classes.bar}>
        <Box className={classes.title}>
          <Text weight={600} truncate>
            {share.name || share.id}
          </Text>
          <Text size="sm" color="gray.4" truncate>
            {image.name}
          </Text>
        </Box>
        <Group spacing={4} noWrap>
          <BarButton label={t("common.button.download")} onClick={download}>
            <TbDownload size={20} />
          </BarButton>
          {onEditFiles && (
            <BarButton
              label={t("account.shares.button.edit")}
              onClick={onEditFiles}
            >
              <TbPlusMinus size={20} />
            </BarButton>
          )}
          {onEditShare && (
            <BarButton label={t("common.button.edit")} onClick={onEditShare}>
              <TbEdit size={20} />
            </BarButton>
          )}
          <BarButton label={t("share.viewer.show-files")} onClick={onShowFiles}>
            <TbLayoutList size={20} />
          </BarButton>
        </Group>
      </Box>
    </Box>
  );
};

export default ImageViewer;
