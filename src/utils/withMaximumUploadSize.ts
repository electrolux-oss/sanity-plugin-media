import type {
  AssetSource,
  AssetSourceUploader,
  AssetSourceUploadFile,
  AssetSourceUploadSubscriber
} from 'sanity'

import {
  findOversizedUploads,
  reportUploadRejections,
  type RejectedUpload,
  type UploadSizeLimit
} from './uploadSizeLimits'

let rejectedUploadCount = 0

const toRejectedUploadFile = ({ file, limit }: RejectedUpload): AssetSourceUploadFile => ({
  id: `rejected-upload-${++rejectedUploadCount}`,
  file,
  progress: 0,
  status: 'error',
  error: new Error(
    `[sanity-plugin-media] ${file.name} exceeds the maximum ${
      limit.kind ? `${limit.kind} ` : ''
    }upload size of ${limit.bytes} bytes`
  )
})

/**
 * Wraps an asset source's `Uploader` so files larger than `limit` are skipped and reported to
 * `subscribeToUploadRejections` listeners, while the rest of the batch still uploads. Sources
 * without an `Uploader` are returned unchanged.
 *
 * When every file is too large, nothing is uploaded and subscribers get an `all-complete` event
 * listing the rejected files as errored. Studio then resets the field's upload state without its
 * generic "Upload failed" toast or a console error, which throwing from `upload` would cause.
 */
export const withMaximumUploadSize = (source: AssetSource, limit: UploadSizeLimit): AssetSource => {
  const BaseUploader = source.Uploader

  if (!BaseUploader) {
    return source
  }

  class SizeLimitedUploader extends BaseUploader {
    readonly #subscribers = new Set<AssetSourceUploadSubscriber>()

    override subscribe(subscriber: AssetSourceUploadSubscriber) {
      this.#subscribers.add(subscriber)
      const unsubscribe = super.subscribe(subscriber)

      return () => {
        this.#subscribers.delete(subscriber)
        unsubscribe()
      }
    }

    override upload(...args: Parameters<AssetSourceUploader['upload']>) {
      const [files, options] = args
      const rejected = findOversizedUploads(files, () => limit)

      if (rejected.length === 0) {
        return super.upload(...args)
      }

      reportUploadRejections(rejected)

      const rejectedFiles = new Set(rejected.map(({ file }) => file))
      const allowed = files.filter(file => !rejectedFiles.has(file))

      if (allowed.length > 0) {
        return super.upload(allowed, options)
      }

      const rejectedUploads = rejected.map(toRejectedUploadFile)

      queueMicrotask(() => {
        this.#subscribers.forEach(subscriber =>
          subscriber({ type: 'all-complete', files: rejectedUploads })
        )
      })

      return rejectedUploads
    }
  }

  return { ...source, Uploader: SizeLimitedUploader }
}
