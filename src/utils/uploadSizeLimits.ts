import type { AssetType } from '../types'

export type UploadKind = 'file' | 'image'

export type MaximumUploadSize = number | { file?: number; image?: number }

export type UploadSizeLimit = {
  bytes: number
  /** Set when images and files have separate limits, so messages can name the one that applied. */
  kind?: UploadKind
}

export type UploadSizeLimits = Partial<Record<UploadKind, UploadSizeLimit>>

export type RejectedUpload = {
  file: File
  limit: UploadSizeLimit
}

type RejectionListener = (rejected: RejectedUpload[]) => void

const listeners = new Set<RejectionListener>()

const isLimit = (value: unknown): value is number => typeof value === 'number' && value > 0

/**
 * Normalizes the `maximumUploadSize` option. A number applies to images and files alike; in the
 * object form, an omitted key means no limit for that kind.
 */
export const resolveUploadSizeLimits = (option?: MaximumUploadSize): UploadSizeLimits => {
  if (typeof option === 'number') {
    return isLimit(option) ? { file: { bytes: option }, image: { bytes: option } } : {}
  }

  return {
    file: isLimit(option?.file) ? { bytes: option.file, kind: 'file' } : undefined,
    image: isLimit(option?.image) ? { bytes: option.image, kind: 'image' } : undefined
  }
}

export const hasUploadSizeLimit = (limits: UploadSizeLimits): boolean =>
  Boolean(limits.file || limits.image)

/** The asset type an upload from the Media tool creates: the forced type, else by MIME type. */
export const getUploadAssetType = (
  file: Pick<File, 'type'>,
  forceAsAssetType?: AssetType
): AssetType => forceAsAssetType || (file.type.indexOf('image') >= 0 ? 'image' : 'file')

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
