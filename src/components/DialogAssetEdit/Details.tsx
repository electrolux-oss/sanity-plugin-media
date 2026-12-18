import { WarningOutlineIcon } from '@sanity/icons/WarningOutline'
import { Stack } from '@sanity/ui'
import type { Control, FieldErrors, UseFormRegister } from 'react-hook-form'

import type { Asset, AssetFormData, TagSelectOption } from '../../types'
import { isImageAsset } from '../../utils/typeGuards'
import FormFieldInputSwitch from '../FormFieldInputSwitch'
import FormFieldInputTags from '../FormFieldInputTags'
import FormFieldInputText from '../FormFieldInputText'
import FormFieldInputTextarea from '../FormFieldInputTextarea'

export type DetailsProps = {
  formUpdating: boolean
  handleCreateTag: (title: string) => void
  control: Control<AssetFormData>
  errors: FieldErrors<AssetFormData>
  register: UseFormRegister<AssetFormData>
  allTagOptions: TagSelectOption[]
  assetTagOptions: TagSelectOption[] | null
  currentAsset: Asset
  creditLine?: {
    enabled: boolean
    excludeSources?: string | string[] | undefined
  }
  aiGenerated?: {
    enabled: boolean
  }
}

export default function Details({
  formUpdating,
  handleCreateTag,
  control,
  errors,
  register,
  allTagOptions,
  assetTagOptions,
  currentAsset,
  creditLine,
  aiGenerated
}: DetailsProps) {
  return (
    <Stack gap={3}>
      {/* Tags */}
      <FormFieldInputTags
        control={control}
        disabled={formUpdating}
        error={errors?.opt?.media?.tags?.message}
        label="Tags"
        name="opt.media.tags"
        onCreateTag={handleCreateTag}
        options={allTagOptions}
        placeholder="Select or create..."
        value={assetTagOptions}
      />
      {/* Filename */}
      <FormFieldInputText
        {...register('originalFilename')}
        disabled={formUpdating}
        error={errors?.originalFilename?.message}
        label="Filename"
        name="originalFilename"
        value={currentAsset?.originalFilename}
      />
      {/* Title */}
      <FormFieldInputText
        {...register('title')}
        disabled={formUpdating}
        error={errors?.title?.message}
        label="Title"
        name="title"
        value={currentAsset?.title}
      />
      {/* !! DEPRECATED !! - Alt text */}
      {isImageAsset(currentAsset) && (
        <FormFieldInputText
          {...register('altText')}
          icon={WarningOutlineIcon}
          disabled
          error={errors?.altText?.message}
          description='This field is deprecated. Use "Alt Texts" tab instead.'
          label="Alt Text"
          name="altText"
          value={currentAsset?.altText}
        />
      )}
      {/* Description */}
      <FormFieldInputTextarea
        {...register('description')}
        disabled={formUpdating}
        error={errors?.description?.message}
        label="Description"
        name="description"
        rows={5}
        value={currentAsset?.description}
      />
      {/* CreditLine */}
      {creditLine?.enabled && (
        <FormFieldInputText
          {...register('creditLine')}
          error={errors?.creditLine?.message}
          label="Credit"
          name="creditLine"
          value={currentAsset?.creditLine}
          disabled={
            formUpdating || creditLine?.excludeSources?.includes(currentAsset?.source?.name)
          }
        />
      )}
      {/* AI-generated */}
      {aiGenerated?.enabled && isImageAsset(currentAsset) && (
        <FormFieldInputSwitch
          control={control}
          description="The image was created with generative AI."
          disabled={formUpdating}
          error={errors?.opt?.media?.aiGenerated?.message}
          label="AI-generated"
          name="opt.media.aiGenerated"
        />
      )}
    </Stack>
  )
}
