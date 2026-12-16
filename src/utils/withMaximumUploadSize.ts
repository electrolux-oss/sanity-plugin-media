import type { AssetSource, AssetSourceUploader } from 'sanity'

import {
  findOversizedUploads,
  reportUploadRejections,
  type UploadSizeLimit
} from './uploadSizeLimits'

/**
 * Wraps an asset source's `Uploader` so files larger than `limit` are rejected before they are
 * uploaded. Sources without an `Uploader` are returned unchanged.
 *
 * Rejections are reported to `subscribeToUploadRejections` listeners (to explain why), then
 * thrown, which makes Studio cancel the upload and reset the field's upload state.
 */
export const withMaximumUploadSize = (source: AssetSource, limit: UploadSizeLimit): AssetSource => {
  const BaseUploader = source.Uploader

  if (!BaseUploader) {
    return source
  }

  class SizeLimitedUploader extends BaseUploader {
    override upload(...args: Parameters<AssetSourceUploader['upload']>) {
      const [files] = args
      const rejected = findOversizedUploads(files, () => limit)

      if (rejected.length > 0) {
        reportUploadRejections(rejected)
        throw new Error(
          `[sanity-plugin-media] ${rejected
            .map(({ file }) => file.name)
            .join(', ')} exceeds the maximum ${limit.kind ? `${limit.kind} ` : ''}upload size of ${
            limit.bytes
          } bytes`
        )
      }

      return super.upload(...args)
    }
  }

  return { ...source, Uploader: SizeLimitedUploader }
}
