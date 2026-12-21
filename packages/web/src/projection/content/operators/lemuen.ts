import {
    closingId,
    isClosing,
} from "arkbattle/content/operators/sniper/deadeye/lemuen/s3/index.js";
import type { Lemuen } from "arkbattle/content/operators/sniper/deadeye/lemuen/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isClosing(unit as Lemuen) ? "S3_End" : null;

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === closingId ? "S3_End" : null;

export const endOnRelease: NonNullable<PresentationModule["endOnRelease"]> = ({
    actionId,
    variant,
}) => actionId === "lemuen/s2-attack" && variant === "AIM";
