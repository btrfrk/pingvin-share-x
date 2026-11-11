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
  useIdle,
  useWindowEvent,
} from "@mantine/hooks";
import { useModals } from "@mantine/modals";
import {
  ReactNode,
  TouchEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  TbChevronLeft,
  TbChevronRight,
  TbDownload,
  TbEdit,
  TbFileZip,
  TbLayoutList,
  TbPhotoOff,
  TbPlusMinus,
} from "react-icons/tb";
import { FormattedMessage } from "react-intl";
import useTranslate from "../../hooks/useTranslate.hook";
import useZipDownload from "../../hooks/useZipDownload.hook";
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
  chrome: {
    transition: "opacity 300ms ease",
  },
  hidden: {
    opacity: 0,
    pointerEvents: "none",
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
  nav: {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    color: theme.white,
    backgroundColor: "rgba(0, 0, 0, 0.35)",
    "&:hover": { backgroundColor: "rgba(0, 0, 0, 0.6)" },
  },
  counter: {
    position: "absolute",
    bottom: theme.spacing.md,
    left: "50%",
    transform: "translateX(-50%)",
    padding: "2px 10px",
    borderRadius: theme.radius.xl,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    fontSize: theme.fontSizes.sm,
    fontVariantNumeric: "tabular-nums",
  },
}));

const imageUrl = (shareId: string, fileId: string) =>
  `/api/shares/${shareId}/files/${fileId}?download=false`;

// Horizontal travel that counts as a swipe.
const SWIPE_DISTANCE = 50;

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

const DownloadAllBarButton = ({
  shareId,
  recipientId,
}: {
  shareId: string;
  recipientId?: string;
}) => {
  const t = useTranslate();
  const { downloadAll } = useZipDownload(shareId, recipientId);
  return (
    <BarButton label={t("share.button.download-all")} onClick={downloadAll}>
      <TbFileZip size={20} />
    </BarButton>
  );
};

const ImageViewer = ({
  share,
  recipientId,
  imageId,
  onImageChange,
  onShowFiles,
  onEditFiles,
  onEditShare,
}: {
  share: Share;
  recipientId?: string;
  imageId?: string;
  onImageChange: (imageId: string) => void;
  onShowFiles: () => void;
  onEditFiles?: () => void;
  onEditShare?: () => void;
}) => {
  const { classes, cx } = useStyles();
  const modals = useModals();
  const t = useTranslate();
  useScrollLock(true);

  // Controls stay until the first interaction, then hide while the pointer
  // rests outside the top bar.
  const idle = useIdle(2500, {
    initialState: false,
    events: ["keydown", "mousemove", "touchmove", "click"],
  });
  const [isBarHovered, setIsBarHovered] = useState(false);
  const chromeClass = cx(
    classes.chrome,
    idle && !isBarHovered && classes.hidden,
  );

  const images = useMemo(() => sortForDisplay(share.files), [share.files]);
  const index = Math.max(
    0,
    images.findIndex((file) => file.id === imageId),
  );
  const image = images[index];
  const previous = images[index - 1];
  const next = images[index + 1];
  const show = (target?: FileMetaData) => target && onImageChange(target.id);

  // File responses carry no cache headers; keep the preloaded images
  // referenced until the next navigation.
  const preloaded = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    preloaded.current = [previous, next]
      .filter((file): file is FileMetaData => !!file)
      .map((file) => {
        const element = new Image();
        element.src = imageUrl(share.id, file.id);
        return element;
      });
  }, [image.id]);

  const touchStart = useRef<{ x: number; y: number }>();
  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };
  const onTouchEnd = (event: TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = undefined;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy))
      show(dx < 0 ? next : previous);
  };

  const [loadedId, setLoadedId] = useState<string>();
  const [failedId, setFailedId] = useState<string>();

  const download = () =>
    shareService.downloadFile(share.id, image.id, recipientId);

  const handleHotkey = getHotkeyHandler([
    ["Escape", onShowFiles],
    ["D", download],
    ["ArrowLeft", () => show(previous)],
    ["ArrowRight", () => show(next)],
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
      <Box
        className={classes.stage}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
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
            src={imageUrl(share.id, image.id)}
            alt={image.name}
            onLoad={() => setLoadedId(image.id)}
            onError={() => setFailedId(image.id)}
          />
        )}
      </Box>

      {previous && (
        <ActionIcon
          className={cx(classes.nav, chromeClass)}
          style={{ left: 16 }}
          size={44}
          radius="xl"
          aria-label={t("share.viewer.previous")}
          onClick={() => show(previous)}
        >
          <TbChevronLeft size={26} />
        </ActionIcon>
      )}
      {next && (
        <ActionIcon
          className={cx(classes.nav, chromeClass)}
          style={{ right: 16 }}
          size={44}
          radius="xl"
          aria-label={t("share.viewer.next")}
          onClick={() => show(next)}
        >
          <TbChevronRight size={26} />
        </ActionIcon>
      )}
      {images.length > 1 && (
        <Box className={cx(classes.counter, chromeClass)}>
          {index + 1} / {images.length}
        </Box>
      )}

      <Box
        className={cx(classes.bar, chromeClass)}
        onMouseEnter={() => setIsBarHovered(true)}
        onMouseLeave={() => setIsBarHovered(false)}
      >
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
          {images.length > 1 && (
            <DownloadAllBarButton
              shareId={share.id}
              recipientId={recipientId}
            />
          )}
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
