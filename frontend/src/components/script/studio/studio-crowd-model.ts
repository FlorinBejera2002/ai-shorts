import { type BufferGeometry, type Object3D, Mesh } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { CrowdLook, CrowdRole } from '@/lib/crowd-look'

/**
 * The people of the crowd, low-poly walking bodies from the Quaternius Posed pack (CC0), baked
 * into one GLB by scripts outside the app. Each node is one part of one body:
 * `stride-<gender>-<role>` for its skin, top, bottom and shoes, and `stride-<gender>-hair<n>`
 * for its hair. See public/coach/people/CREDITS.md.
 */
export const CROWD_PEOPLE_URL = '/coach/people/crowd-people.glb'

const HAIR_NODE = /^(.+)-hair\d+$/
const ROLE_NODE = /^(.+)-(skin|hair|top|bottom|shoes|fixed)$/

let loading: Promise<CrowdLook[] | undefined> | undefined

/**
 * The crowd's bodies, loaded once for the session. Resolves to undefined when the file does
 * not load, so the crowd keeps its procedural figures.
 */
export function loadCrowdLooks(): Promise<CrowdLook[] | undefined> {
  loading ??= new GLTFLoader()
    .loadAsync(CROWD_PEOPLE_URL)
    .then(({ scene }) => looksFromScene(scene))
    .catch(() => {
      // A failed download is tried again the next time a scene shows a crowd.
      loading = undefined
      return undefined
    })
  return loading
}

/** Groups the parts of a loaded scene into looks: one per body, with the hair each body can wear. */
export function looksFromScene(scene: Object3D): CrowdLook[] {
  const bodies = new Map<string, CrowdLook>()
  const look = (key: string): CrowdLook => {
    let body = bodies.get(key)
    if (!body) {
      body = { pieces: [], hairs: [] }
      bodies.set(key, body)
    }
    return body
  }
  for (const node of scene.children) {
    const geometry = geometryOf(node)
    if (!geometry) continue
    const hair = HAIR_NODE.exec(node.name)
    if (hair) {
      look(hair[1]!).hairs.push({ role: 'hair', geometry })
      continue
    }
    const role = ROLE_NODE.exec(node.name)
    if (role) look(role[1]!).pieces.push({ role: role[2] as CrowdRole, geometry })
  }
  return [...bodies.values()].filter((body) => body.pieces.length > 0)
}

/** The geometry of a node, merged over its meshes when the node has several primitives. */
function geometryOf(node: Object3D): BufferGeometry | undefined {
  const geometries: BufferGeometry[] = []
  node.traverse((child) => {
    if (child instanceof Mesh) geometries.push(child.geometry)
  })
  if (geometries.length === 0) return undefined
  if (geometries.length === 1) return geometries[0]
  return mergeGeometries(geometries) ?? undefined
}

