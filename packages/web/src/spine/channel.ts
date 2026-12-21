import type { AnimKey, Sequence, Clip } from "./bindings.js";
import type { ChannelTime } from "./frame.js";

export interface Part {
    readonly key: AnimKey;
    readonly length: number;
    readonly speed: number;
}

export interface Channel extends ChannelTime {
    readonly begin: Part | undefined;
    readonly body: Part | undefined;
    readonly end: Part | undefined;
}

export interface Playback {
    readonly part: Part;
    readonly speed: number;
    readonly offset: number;
}

export function prepare(
    sequence: Sequence,
    time: ChannelTime,
    clips: Readonly<Record<AnimKey, Clip>>,
    duration: (name: string) => number | undefined,
): Channel {
    function part(key: AnimKey | undefined): Part | undefined {
        if (!key) {
            return undefined;
        }
        const clip = clips[key];
        const length = clip && duration(clip.name);
        return length && clip.speed > 0 ? { key, length, speed: clip.speed } : undefined;
    }
    return {
        startedAtSeconds: time.startedAtSeconds,
        endsAtSeconds: time.endsAtSeconds,
        begin: part(sequence.begin),
        body: part(sequence.body),
        end: part(sequence.end),
    };
}

export function sample(channel: Channel, timeSeconds: number): Playback | null {
    const { startedAtSeconds, endsAtSeconds, begin, body, end } = channel;
    const elapsed = timeSeconds - startedAtSeconds;
    const duration = endsAtSeconds === null ? Infinity : endsAtSeconds - startedAtSeconds;
    if (elapsed < 0 || elapsed >= duration) {
        return null;
    }

    const opening = begin ? begin.length / begin.speed : 0;
    const closing = end ? end.length / end.speed : 0;
    const speedUp = Math.max(1, (opening + closing) / duration);
    const bodyStart = opening / speedUp;
    const bodyEnd = speedUp > 1 ? bodyStart : duration - closing;

    if (begin && elapsed < bodyStart) {
        const speed = begin.speed * speedUp;
        return { part: begin, speed, offset: elapsed * speed };
    }
    if (end && elapsed >= bodyEnd) {
        const speed = end.speed * speedUp;
        return { part: end, speed, offset: (elapsed - bodyEnd) * speed };
    }
    if (!body) {
        return null;
    }
    return {
        part: body,
        speed: body.speed,
        offset: ((elapsed - bodyStart) * body.speed) % body.length,
    };
}
