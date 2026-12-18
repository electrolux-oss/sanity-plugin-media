import { createContext, useContext, useMemo } from 'react'
import type { PropsWithChildren } from 'react'

import type { MediaToolOptions } from '../types'
import { resolveUploadSizeLimits, type UploadSizeLimits } from '../utils/uploadSizeLimits'

type ContextProps = {
  aiGenerated: { enabled: boolean }
  components: MediaToolOptions['components']
  createTagsOnUpload: boolean
  creditLine: MediaToolOptions['creditLine']
  directUploads: MediaToolOptions['directUploads']
  excludeTagSlugs: string[]
  languages: MediaToolOptions['languages']
  uploadSizeLimits: UploadSizeLimits
}

const ToolOptionsContext = createContext<ContextProps | null>(null)

type Props = {
  options?: MediaToolOptions | void
}

export const ToolOptionsProvider = ({ options, children }: PropsWithChildren<Props>) => {
  const value = useMemo<ContextProps>(() => {
    let creditLineExcludeSources

    if (options?.creditLine?.excludeSources) {
      creditLineExcludeSources = Array.isArray(options?.creditLine?.excludeSources)
        ? options.creditLine.excludeSources
        : [options?.creditLine?.excludeSources]
    }

    return {
      aiGenerated: {
        enabled: options?.aiGenerated?.enabled ?? false
      },
      components: {
        details: options?.components?.details
      },
      createTagsOnUpload: options?.createTagsOnUpload ?? true,
      creditLine: {
        enabled: options?.creditLine?.enabled || false,
        excludeSources: creditLineExcludeSources
      },
      directUploads: options?.directUploads ?? true,
      excludeTagSlugs: options?.excludeTags ?? [],
      languages: [...(options?.languages ?? [])].sort((a, b) => {
        return (b.default ? 1 : 0) - (a.default ? 1 : 0)
      }),
      uploadSizeLimits: resolveUploadSizeLimits(options?.maximumUploadSize)
    }
  }, [options])

  return <ToolOptionsContext.Provider value={value}>{children}</ToolOptionsContext.Provider>
}

export const useToolOptions = () => {
  const context = useContext(ToolOptionsContext)

  if (!context) {
    throw new Error('useToolOptions must be used within an ToolOptionsProvider')
  }

  return context
}
