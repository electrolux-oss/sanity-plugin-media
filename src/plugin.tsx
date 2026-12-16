import { EditIcon } from '@sanity/icons/Edit'
import { ImageIcon } from '@sanity/icons/Image'
import {
  type AssetSource,
  type AssetSourceResolver,
  definePlugin,
  type Tool as SanityTool
} from 'sanity'

import AssetSourcesInput from './components/AssetSourcesInput'
import EditAssetTool from './components/EditAssetTool'
import FormBuilderTool from './components/FormBuilderTool'
import Tool from './components/Tool'
import UploadRejectionToasts from './components/UploadRejectionToasts'
import { EDIT_MEDIA_SOURCE_NAME } from './constants'
import { ToolOptionsProvider } from './contexts/ToolOptionsContext'
import mediaTag from './schemas/tag'
import type { MediaToolOptions } from './types'
import {
  hasUploadSizeLimit,
  resolveUploadSizeLimits,
  type UploadSizeLimit
} from './utils/uploadSizeLimits'
import { withMaximumUploadSize } from './utils/withMaximumUploadSize'
import { withUploaderRecording } from './utils/withUploaderRecording'

const plugin = {
  icon: ImageIcon,
  name: 'media',
  title: 'Media'
}

export const mediaAssetSource = {
  ...plugin,
  component: FormBuilderTool,
  uploadMode: 'component'
} satisfies AssetSource

const selectOnlyMediaAssetSource = {
  ...plugin,
  component: FormBuilderTool
} satisfies AssetSource

const editMediaAssetSource = {
  icon: EditIcon,
  name: EDIT_MEDIA_SOURCE_NAME,
  // oxlint-disable-next-line typescript/no-deprecated -- i18nKey needs a registered locale bundle, which the plugin doesn't ship
  title: 'Edit Media',
  component: EditAssetTool
} satisfies AssetSource

const tool = {
  ...plugin,
  component: Tool,
  __internalApplicationType: 'sanity/media'
} satisfies SanityTool

export const media = definePlugin<MediaToolOptions | void>(options => {
  const uploadSizeLimits = resolveUploadSizeLimits(options?.maximumUploadSize)

  const createAssetSourceResolver =
    (limit?: UploadSizeLimit): AssetSourceResolver =>
    (prev, { currentUser, getClient }) => {
      const client = getClient({ apiVersion: '2022-10-01' })

      const sources = prev.map(source => {
        const recorded = currentUser
          ? withUploaderRecording(source, {
              client,
              uploader: { id: currentUser.id }
            })
          : source

        return limit ? withMaximumUploadSize(recorded, limit) : recorded
      })

      return [
        ...sources,
        options?.uploadMenu === false ? selectOnlyMediaAssetSource : mediaAssetSource,
        editMediaAssetSource
      ]
    }

  return {
    name: 'media',
    studio: {
      components: {
        layout: props => (
          <ToolOptionsProvider options={options}>
            {hasUploadSizeLimit(uploadSizeLimits) ? <UploadRejectionToasts /> : null}
            {props.renderDefault(props)}
          </ToolOptionsProvider>
        )
      }
    },
    form: {
      components: {
        input: AssetSourcesInput
      },
      file: {
        assetSources: createAssetSourceResolver(uploadSizeLimits.file)
      },
      image: {
        assetSources: createAssetSourceResolver(uploadSizeLimits.image)
      }
    },
    schema: {
      types: [mediaTag]
    },
    tools: prev => {
      return [...prev, tool]
    }
  }
})
