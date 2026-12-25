import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

/** Small vibrations that make saves feel solid. Nothing happens in a desktop browser. */

const native = Capacitor.isNativePlatform();

/** A save, delete or payment went through. */
export const tapSaved = () => {
  if (native) void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
};

/** Something was undone. */
export const tapUndone = () => {
  if (native) void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => undefined);
};

/** A save failed. */
export const tapFailed = () => {
  if (native) void Haptics.notification({ type: NotificationType.Warning }).catch(() => undefined);
};

/** Pulled down far enough to refresh. */
export const tapTick = () => {
  if (native) void Haptics.selectionChanged().catch(() => undefined);
};
