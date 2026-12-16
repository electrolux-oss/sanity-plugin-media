import type { AssetType } from '../types'

export type UploadKind = 'file' | 'image'

export type MaximumUploadSize = number | { file?: number; image?: number }

export type UploadSizeLimit = {
  bytes: number
  kind?: UploadKind
}

export type UploadSizeLimits = Partial<Record<UploadKind, UploadSizeLimit>>

export type RejectedUpload = {
  file: File
  limit: UploadSizeLimit
}

type RejectionListener = (rejected: RejectedUpload[]) => void

const listeners = new Set<RejectionListener>()

const toBytes = (value: unknown): number | undefined => {
  const bytes = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof bytes === 'number' && Number.isFinite(bytes) && bytes > 0 ? bytes : undefined
}

/**
 * Normalizes the `maximumUploadSize` option. A number applies to images and files alike; in the
 * object form, an omitted key means no limit for that kind. Numeric strings (e.g. from an
 * environment variable) are accepted; any other value sets no limit and logs a warning.
 */
export const resolveUploadSizeLimits = (option?: unknown): UploadSizeLimits => {
  if (option === undefined || option === null || option === 0) {
    return {}
  }

  if (typeof option === 'number' || typeof option === 'string') {
    const bytes = toBytes(option)

    if (bytes === undefined) {
      console.warn(
        `[sanity-plugin-media] Ignoring maximumUploadSize ${JSON.stringify(option)}: expected a positive number of bytes`
      )
      return {}
    }

    return { file: { bytes }, image: { bytes } }
  }

  if (typeof option !== 'object') {
    console.warn(
      '[sanity-plugin-media] Ignoring maximumUploadSize: expected a number or { image?, file? }'
    )
    return {}
  }

  const { file, image } = option as { file?: unknown; image?: unknown }
  const fileBytes = toBytes(file)
  const imageBytes = toBytes(image)

  return {
    file: fileBytes === undefined ? undefined : { bytes: fileBytes, kind: 'file' },
    image: imageBytes === undefined ? undefined : { bytes: imageBytes, kind: 'image' }
  }
}

export const hasUploadSizeLimit = (limits: UploadSizeLimits): boolean =>
  Boolean(limits.file || limits.image)

/** The asset type an upload from the Media tool creates: the forced type, else `image/*` or file. */
export const getUploadAssetType = (
  file: Pick<File, 'type'>,
  forceAsAssetType?: AssetType
): AssetType => forceAsAssetType || (file.type.startsWith('image/') ? 'image' : 'file')

export const getUploadSizeLimit = (
  limits: UploadSizeLimits,
  assetType: AssetType
): UploadSizeLimit | undefined => (assetType === 'image' ? limits.image : limits.file)

export const findOversizedUploads = (
  files: File[],
  getLimit: (file: File) => UploadSizeLimit | undefined
): RejectedUpload[] =>
  files.flatMap(file => {
    const limit = getLimit(file)
    return limit && file.size > limit.bytes ? [{ file, limit }] : []
  })

/** Groups rejected uploads by the limit they exceeded, in order of first appearance. */
export const groupRejectedUploads = (
  rejected: RejectedUpload[]
): { files: File[]; limit: UploadSizeLimit }[] => {
  const groups = new Map<string, { files: File[]; limit: UploadSizeLimit }>()

  rejected.forEach(({ file, limit }) => {
    const key = `${limit.kind ?? ''}:${limit.bytes}`
    const group = groups.get(key)

    if (group) {
      group.files.push(file)
    } else {
      groups.set(key, { files: [file], limit })
    }
  })

  return [...groups.values()]
}

export const subscribeToUploadRejections = (listener: RejectionListener): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const reportUploadRejections = (rejected: RejectedUpload[]) => {
  if (rejected.length === 0) {
    return
  }

  listeners.forEach(listener => listener(rejected))
}
