import type { AssetSource, AssetSourceUploader } from 'sanity'

import {
  findOversizedUploads,
  reportUploadRejections,
  type UploadSizeLimit
} from './uploadSizeLimits'

/**
 * Wraps an asset source's `Uploader` so files larger than `limit` are skipped and reported to
 * `subscribeToUploadRejections` listeners, while the rest of the batch still uploads. Sources
 * without an `Uploader` are returned unchanged.
 *
 * When every file is too large it throws instead, which makes Studio cancel the upload and reset
 * the field's upload state.
 */
export const withMaximumUploadSize = (source: AssetSource, limit: UploadSizeLimit): AssetSource => {
  const BaseUploader = source.Uploader

  if (!BaseUploader) {
    return source
  }

  class SizeLimitedUploader extends BaseUploader {
    override upload(...args: Parameters<AssetSourceUploader['upload']>) {
      const [files, options] = args
      const rejected = findOversizedUploads(files, () => limit)

      if (rejected.length === 0) {
        return super.upload(...args)
      }

      reportUploadRejections(rejected)

      const rejectedFiles = new Set(rejected.map(({ file }) => file))
      const allowed = files.filter(file => !rejectedFiles.has(file))

      if (allowed.length === 0) {
        throw new Error(
          `[sanity-plugin-media] ${rejected.map(({ file }) => file.name).join(', ')} ${
            rejected.length === 1 ? 'exceeds' : 'exceed'
          } the maximum ${limit.kind ? `${limit.kind} ` : ''}upload size of ${limit.bytes} bytes`
        )
      }

      return super.upload(allowed, options)
    }
  }

  return { ...source, Uploader: SizeLimitedUploader }
}
