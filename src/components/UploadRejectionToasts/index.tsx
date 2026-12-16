import { useToast } from '@sanity/ui/toast'
import filesize from 'filesize'
import { useEffect } from 'react'

import { groupRejectedUploads, subscribeToUploadRejections } from '../../utils/uploadSizeLimits'

const formatSize = (bytes: number) => filesize(bytes, { base: 10, round: 0 })

const UploadRejectionToasts = () => {
  const toast = useToast()

  useEffect(
    () =>
      subscribeToUploadRejections(rejected => {
        const description = groupRejectedUploads(rejected)
          .map(({ files, limit }) => {
            const fileList = files
              .map(file => `"${file.name}" (${formatSize(file.size)})`)
              .join(', ')

            return `${fileList} ${files.length === 1 ? 'exceeds' : 'exceed'} the maximum ${
              limit.kind ? `${limit.kind} ` : ''
            }upload size of ${formatSize(limit.bytes)}.`
          })
          .join(' ')

        toast.push({
          closable: true,
          duration: 10000,
          status: 'error',
          title: rejected.length === 1 ? 'File is too large' : 'Files are too large',
          description
        })
      }),
    [toast]
  )

  return null
}

export default UploadRejectionToasts
