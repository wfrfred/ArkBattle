import { createContext } from "preact";
import { useContext, useState } from "preact/hooks";
import { catalog } from "./operators.js";

type Kind =
    | "avatar"
    | "portrait"
    | "profession"
    | "professionMark"
    | "branch"
    | "module"
    | "skill"
    | "enemy"
    | "bond"
    | "item"
    | "shop"
    | "theme";
type ArtworkIndex = Partial<Record<Kind | "avatarE2" | "portraitE2", Record<string, string>>> & {
    readonly skillReady?: string;
    readonly boss?: string;
    readonly scenes?: Readonly<Record<string, Readonly<Record<string, string>>>>;
};

export const ArtworkContext = createContext<ArtworkIndex>({});
export const base = "/__arkbattle-spine/";
const options = new Map(catalog.map((entry) => [entry.id, entry]));
const modules = new Map(
    catalog.flatMap((entry) => entry.modules.map((module) => [module.id, module.icon] as const)),
);

export async function loadArtwork(): Promise<ArtworkIndex> {
    try {
        const response = await fetch(base + "artwork.json");
        return response.ok ? ((await response.json()) as ArtworkIndex) : {};
    } catch {
        return {};
    }
}

export function installHudArtwork(root: HTMLElement, artwork: ArtworkIndex): void {
    function install(property: string, path: string | undefined) {
        if (!path) {
            return;
        }
        const icon = new Image();
        icon.onload = () => {
            root.style.setProperty(property, `url("${icon.src}")`);
        };
        icon.src = base + path;
    }

    install("--ark-skill-ready-icon", artwork.skillReady);
    install("--ark-boss-icon", artwork.boss);
}

export function Artwork(props: { kind: Kind; id: string; elite?: number; class?: string }) {
    const { kind, id, elite } = props;
    const index = useContext(ArtworkContext);
    const [failed, setFailed] = useState<string | null>(null);
    const option = options.get(id);
    const profession = option?.professionId.toLowerCase() ?? "";
    const key =
        kind === "module"
            ? modules.get(id)
            : kind === "profession" || kind === "professionMark"
              ? profession
              : kind === "branch"
                ? option?.branchId
                : id;
    let url = key && index[kind]?.[key];
    if (kind === "professionMark") {
        url ??= index.profession?.[profession];
    }
    if (kind === "avatar" || kind === "portrait") {
        if (elite === 2) {
            url = index[kind === "avatar" ? "avatarE2" : "portraitE2"]?.[id] ?? url;
        }
        url ??= index.profession?.[profession];
    }
    if (!url || url === failed) {
        return null;
    }
    return (
        <img
            src={base + url}
            alt=""
            class={props.class}
            loading="lazy"
            draggable={false}
            onError={() => {
                setFailed(url);
            }}
        />
    );
}
