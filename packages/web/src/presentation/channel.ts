import type { ClipSample } from "../scene/index.js";
import type { AnimKey, Clip, Sequence } from "./bindings.js";
import type { ClipLibrary } from "./model.js";

export type Timeline = Sequence & {
    readonly startedAtSeconds: number;
    readonly endsAtSeconds: number | null;
};

export interface Part extends Clip {
    readonly key: AnimKey;
    readonly length: number;
}

export interface Span {
    readonly part: Part;
    readonly target: AnimKey;
    readonly start: number;
    readonly end: number;
    readonly holdFrom?: number;
}

export function resolve(model: ClipLibrary, key?: AnimKey, factor = 1): Part | undefined {
    if (!key || !(factor > 0)) {
        return undefined;
    }
    const clip = model.binding.clips[key];
    const length = clip && model.duration(clip.name);
    return length && length > 0 && clip.speed > 0
        ? { ...clip, key, length, speed: clip.speed / factor }
        : undefined;
}

export function channel(model: ClipLibrary, timeline: Timeline, factor = 1): Span[] {
    const start = timeline.startedAtSeconds;
    const end = timeline.endsAtSeconds ?? Infinity;
    if (end <= start) {
        return [];
    }
    const begin = resolve(model, timeline.begin, factor);
    const body = resolve(model, timeline.body, factor);
    const finish = resolve(model, timeline.end, factor);
    const opening = begin ? begin.length / begin.speed : 0;
    const closing = finish ? finish.length / finish.speed : 0;
    const speedUp = Math.max(1, (opening + closing) / (end - start));
    const bodyStart = start + opening / speedUp;
    const bodyEnd = speedUp > 1 ? bodyStart : end - closing;
    const spans: Span[] = [];
    if (begin) {
        spans.push({
            part: { ...begin, speed: begin.speed * speedUp },
            target: begin.key,
            start,
            end: body ? bodyStart : bodyEnd,
            ...(!body && { holdFrom: bodyStart }),
        });
    }
    if (body && bodyStart < bodyEnd) {
        spans.push({ part: body, target: body.key, start: bodyStart, end: bodyEnd });
    }
    if (finish && bodyEnd < end) {
        spans.push({
            part: { ...finish, speed: finish.speed * speedUp },
            target: finish.key,
            start: bodyEnd,
            end,
        });
    }
    return spans;
}

export function sample(span: Span, time: number): ClipSample {
    const { name, loop, length, speed } = span.part;
    if (span.holdFrom !== undefined && time >= span.holdFrom) {
        return { name, loop, localSeconds: length };
    }
    const elapsed = Math.max(0, time - span.start) * speed;
    return { name, loop, localSeconds: loop ? elapsed % length : Math.min(elapsed, length) };
}
