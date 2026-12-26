import * as THREE from "three";
import {
    isSceneWater,
    loadScenePack,
    mergeSceneChunks,
    PACK_IMAGES,
    resetBoardPack,
    sceneMaterialKey,
    type SceneChunk,
    type SceneMaterial,
} from "@stronghold/board3d/load";
import {
    focusUniforms,
    makeTexture,
    sceneEnvTexture,
    sceneMaterial,
    sceneWaterDecalMaterial,
    waterMaterial,
} from "@stronghold/board3d/materials";
import type { Scenery } from "../scenery.js";

function geometryFor(chunk: SceneChunk): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(chunk.position, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(chunk.normal, 4, true));
    geometry.setAttribute("uv", new THREE.BufferAttribute(chunk.uv, 2));
    geometry.setAttribute("aLm", new THREE.BufferAttribute(chunk.uv1, 2));
    geometry.setAttribute("aColor", new THREE.BufferAttribute(chunk.color, 4, true));
    geometry.setIndex(new THREE.BufferAttribute(chunk.index, 1));
    geometry.computeBoundingSphere();
    return geometry;
}

// Stronghold shades in a Z-up world. Keep its light, reflection probe and water UVs
// in that frame even when the caller rotates and translates the whole piece.
function shadeInPieceSpace(material: THREE.ShaderMaterial): void {
    const varying = "varying vec3 vPieceCamera;\n";
    material.vertexShader =
        varying +
        material.vertexShader.replace("mat3(modelMatrix) * normal", "normal").replace(
            "vWorld = w.xyz;",
            `vWorld = position;
            vPieceCamera = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;`,
        );
    material.fragmentShader =
        varying + material.fragmentShader.replaceAll("cameraPosition", "vPieceCamera");
}

interface Bucket {
    info: SceneMaterial;
    chunks: SceneChunk[];
    surface: boolean;
    water: boolean;
}

export async function loadPiece(
    stageId: string,
    piece: string,
    url: (group: string, key: string) => string | undefined,
): Promise<Scenery | null> {
    const loader = new THREE.ImageLoader();
    const assets = {
        local: () => Promise.resolve(),
        localUrl: url,
        image: (src: string) => loader.loadAsync(src),
    };
    // The vendor memoizes even pending requests by stage ID alone. Detach this
    // promise before yielding so concurrent URL resolvers cannot share a pack.
    const pending = loadScenePack(assets, stageId);
    resetBoardPack();
    const pack = await pending;
    if (pack?.doc.layout !== "pieces" || !Object.hasOwn(pack.doc.pieceGrid, piece)) {
        return null;
    }
    const { doc, images } = pack;
    const buckets = new Map<string, Bucket>();
    for (const chunk of pack.chunks) {
        if (chunk.group !== piece) {
            continue;
        }
        const info = doc.materials[chunk.material];
        if (!info) {
            return null;
        }
        const key = sceneMaterialKey(chunk, info);
        let bucket = buckets.get(key);
        if (!bucket) {
            const surface = isSceneWater(info, chunk.material);
            bucket = { info, chunks: [], surface, water: surface || info.kind === "water" };
            buckets.set(key, bucket);
        }
        bucket.chunks.push(chunk);
    }
    if (!buckets.size) {
        return null;
    }

    const group = new THREE.Group();
    const textures = new Map<HTMLImageElement, THREE.Texture>();
    const resources = new Set<{ dispose(): void }>();
    const time = new THREE.Uniform(0);
    function dispose(): void {
        group.removeFromParent();
        group.clear();
        textures.clear();
        for (const resource of resources) {
            resource.dispose();
        }
        resources.clear();
    }

    function texture(image: HTMLImageElement | null | undefined, srgb: boolean, repeat = true) {
        if (!image) {
            throw new Error("Missing scene texture");
        }
        let result = textures.get(image);
        if (!result) {
            result = makeTexture(THREE, image, { srgb, repeat, aniso: repeat ? 8 : 1 });
            textures.set(image, result);
            resources.add(result);
        }
        return result;
    }
    function waterImage(slot: "waterN" | "caustics") {
        const src = url(...PACK_IMAGES[slot]);
        return src ? assets.image(src) : null;
    }

    try {
        const focus = focusUniforms(THREE);
        focus.uFocusDim.value = 1;
        const env = images.env && sceneEnvTexture(THREE, images.env, doc.env);
        if (doc.env && !env) {
            return null;
        }
        if (env) {
            resources.add(env);
        }
        const reflection = { env, envRange: doc.env?.range, envMips: doc.env?.mips };
        let waterMaps;
        if (Array.from(buckets.values()).some((bucket) => bucket.water)) {
            const [normal, caustics] = await Promise.all([
                waterImage("waterN"),
                waterImage("caustics"),
            ]);
            waterMaps = { waterN: texture(normal, false), caustics: texture(caustics, false) };
        }

        for (const { info, chunks, surface, water } of buckets.values()) {
            const chunk = mergeSceneChunks(chunks);
            if (!chunk) {
                throw new Error("Empty scene mesh");
            }
            let material: THREE.ShaderMaterial;
            if (water && waterMaps) {
                material = surface
                    ? waterMaterial(THREE, waterMaps, focus, info, reflection)
                    : sceneWaterDecalMaterial(THREE, waterMaps, focus, info);
                material.uniforms.uTime = time;
            } else {
                material = sceneMaterial(
                    THREE,
                    {
                        ...reflection,
                        info,
                        light: doc.light,
                        lightRange: doc.lightRange,
                        lightEncoding: doc.lightEncoding,
                        map: info.map ? texture(images.tex[info.map], true) : null,
                        lightMap:
                            chunk.lightmap >= 0
                                ? texture(images.lm[chunk.lightmap], false, false)
                                : null,
                        normalMap: info.normalMap
                            ? texture(images.data[info.normalMap], false)
                            : null,
                        glossMap: info.glossMap ? texture(images.data[info.glossMap], false) : null,
                        emissionMap: info.emissionMap
                            ? texture(images.tex[info.emissionMap], true)
                            : null,
                    },
                    focus,
                );
            }
            resources.add(material);
            shadeInPieceSpace(material);
            const geometry = geometryFor(chunk);
            resources.add(geometry);
            const mesh = new THREE.Mesh(geometry, material);
            mesh.name = chunk.material;
            const blend: unknown = material.userData.blend;
            mesh.renderOrder = water ? 1 : blend === "blend" ? 2 : blend === "cutout" ? -3 : -4;
            group.add(mesh);
        }
        return {
            group,
            dispose,
            update(timeSeconds) {
                time.value = timeSeconds;
            },
        };
    } catch {
        dispose();
        return null;
    }
}
