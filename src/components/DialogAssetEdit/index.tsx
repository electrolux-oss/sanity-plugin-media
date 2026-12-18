import { zodResolver } from '@hookform/resolvers/zod'
import type { MutationEvent } from '@sanity/client'
import { WarningOutlineIcon } from '@sanity/icons/WarningOutline'
import { Box, Button, Card, Flex, Stack, Tab, TabList, TabPanel, Text } from '@sanity/ui'
import groq from 'groq'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import type { SubmitHandler } from 'react-hook-form'
import { useDispatch } from 'react-redux'
import { useColorSchemeValue } from 'sanity'

import { useToolOptions } from '../../contexts/ToolOptionsContext'
import { createAssetFormSchema } from '../../formSchema'
import useTypedSelector from '../../hooks/useTypedSelector'
import useUniqueReferringDocuments from '../../hooks/useUniqueReferringDocuments'
import useVersionedClient from '../../hooks/useVersionedClient'
import { assetsActions, selectAssetById } from '../../modules/assets'
import { dialogActions } from '../../modules/dialog'
import { selectTags, selectTagSelectOptions, tagsActions } from '../../modules/tags'
import type { Asset, AssetFormData, DialogAssetEditProps, TagSelectOption } from '../../types'
import getTagSelectOptions from '../../utils/getTagSelectOptions'
import imageDprUrl from '../../utils/imageDprUrl'
import sanitizeFormData from '../../utils/sanitizeFormData'
import { isAssetDocument, isFileAsset, isImageAsset } from '../../utils/typeGuards'
import AssetMetadata from '../AssetMetadata'
import Dialog from '../Dialog'
import DocumentList from '../DocumentList'
import FileAssetPreview from '../FileAssetPreview'
import FormFieldInputText from '../FormFieldInputText'
import FormSubmitButton from '../FormSubmitButton'
import Image from '../Image'
import Details from './Details'
import type { DetailsProps } from './Details'

type Props = {
  children: ReactNode
  dialog: DialogAssetEditProps
}

function renderDefaultDetails(props: DetailsProps) {
  return <Details {...props} />
}

const DialogAssetEdit = (props: Props) => {
  const {
    children,
    dialog: { assetId, id, lastCreatedTag, lastRemovedTagIds }
  } = props

  const client = useVersionedClient()
  const scheme = useColorSchemeValue()

  const dispatch = useDispatch()
  const assetItem = useTypedSelector(state => selectAssetById(state, String(assetId))) // TODO: check casting
  const asset = assetItem?.asset
  const tags = useTypedSelector(selectTags)
  const { isLoading, referringDocuments } = useUniqueReferringDocuments(String(assetId))

  const assetUpdatedPrev = useRef<string | undefined>(undefined)

  // Generate a snapshot of the current asset
  const [assetSnapshot, setAssetSnapshot] = useState(assetItem?.asset)
  const [tabSection, setTabSection] = useState<'details' | 'altTexts' | 'references'>('details')

  const currentAsset = assetItem ? assetItem?.asset : assetSnapshot
  const allTagOptions = getTagSelectOptions(tags)

  const shouldValidateAltTexts = currentAsset ? isImageAsset(currentAsset) : false

  const assetTagOptions = useTypedSelector(selectTagSelectOptions(currentAsset))

  // Check if credit line and AI-generated options are configured
  const {
    aiGenerated,
    creditLine,
    components: { details: CustomDetails } = {},
    languages
  } = useToolOptions()

  // Only enabled Studios edit (and write) the AI-generated flag, and only on images
  const showAiGenerated = aiGenerated.enabled && !!currentAsset && isImageAsset(currentAsset)

  const assetFormSchema = createAssetFormSchema(languages, shouldValidateAltTexts)

  const generateDefaultValues = useCallback(
    (asset?: Asset): AssetFormData => {
      return {
        altTexts: asset?.altTexts || {},
        creditLine: asset?.creditLine || '',
        description: asset?.description || '',
        originalFilename: asset?.originalFilename || '',
        opt: {
          media: {
            ...(showAiGenerated && { aiGenerated: asset?.opt?.media?.aiGenerated === true }),
            tags: assetTagOptions
          }
        },
        title: asset?.title || ''
      }
    },
    [assetTagOptions, showAiGenerated]
  )

  const {
    control,
    // Read the formState before render to subscribe the form state through Proxy
    formState: { errors, isDirty, isValid },
    getValues,
    handleSubmit,
    register,
    reset,
    setValue,
    trigger
  } = useForm<AssetFormData>({
    defaultValues: generateDefaultValues(assetItem?.asset),
    mode: 'all',
    resolver: zodResolver(assetFormSchema)
  })

  useEffect(() => {
    void trigger()
  }, [trigger])

  const defaultLanguageCode = languages.find(language => language.default)?.code
  const altTextsError = [
    errors?.altTexts?.root?.message,
    errors?.altTexts?.message,
    defaultLanguageCode ? errors?.altTexts?.[defaultLanguageCode]?.message : undefined
  ].find(message => typeof message === 'string')

  const formUpdating = !assetItem || assetItem?.updating

  const handleClose = useCallback(() => {
    dispatch(dialogActions.remove({ id }))
  }, [dispatch, id])

  const handleDelete = useCallback(() => {
    if (!assetItem?.asset) {
      return
    }

    dispatch(
      dialogActions.showConfirmDeleteAssets({
        assets: [assetItem],
        closeDialogId: assetItem?.asset._id
      })
    )
  }, [assetItem, dispatch])

  const handleAssetUpdate = useCallback((update: MutationEvent) => {
    const { result, transition } = update
    if (result && transition === 'update' && isAssetDocument(result)) {
      // Regenerate asset snapshot
      setAssetSnapshot(result)
    }
  }, [])

  const handleCreateTag = useCallback(
    (tagName: string) => {
      // Dispatch action to create new tag
      dispatch(
        tagsActions.createRequest({
          assetId: currentAsset?._id,
          name: tagName
        })
      )
    },
    [currentAsset?._id, dispatch]
  )

  // Submit react-hook-form
  const onSubmit: SubmitHandler<AssetFormData> = useCallback(
    formData => {
      if (!asset) {
        return
      }

      const { altText: _deprecatedAltText, ...sanitizedFormData } = sanitizeFormData(formData)

      // Write the AI-generated flag only when the editor changed it, so untouched images stay unset
      const { aiGenerated, ...media } = sanitizedFormData.opt.media
      const aiGeneratedChanged =
        typeof aiGenerated === 'boolean' && aiGenerated !== (asset.opt?.media?.aiGenerated === true)

      dispatch(
        assetsActions.updateRequest({
          asset,
          closeDialogId: asset._id,
          formData: {
            ...sanitizedFormData,
            // Map tags to sanity references
            opt: {
              media: {
                ...media,
                ...(aiGeneratedChanged && { aiGenerated }),
                tags:
                  sanitizedFormData.opt.media.tags?.map((tag: TagSelectOption) => ({
                    _ref: tag.value,
                    _type: 'reference',
                    _weak: true
                  })) || null
              }
            }
          }
        })
      )
    },
    [asset, dispatch]
  )

  // Listen for asset mutations and update snapshot
  useEffect(() => {
    if (!asset) {
      return undefined
    }

    // Remember that Sanity listeners ignore joins, order clauses and projections
    const subscriptionAsset = client
      .listen(groq`*[_id == $id]`, { id: asset._id })
      .subscribe(handleAssetUpdate)

    return () => {
      subscriptionAsset?.unsubscribe()
    }
  }, [asset, client, handleAssetUpdate])

  // Update tags form field (react-select) when a new _inline_ tag has been created
  useEffect(() => {
    if (lastCreatedTag) {
      const existingTags = getValues('opt.media.tags') ?? []
      const updatedTags = existingTags.concat([lastCreatedTag])
      setValue('opt.media.tags', updatedTags, { shouldDirty: true })
    }
  }, [getValues, lastCreatedTag, setValue])

  // Update tags form field (react-select) when an _inline_ tag has been removed elsewhere
  useEffect(() => {
    if (lastRemovedTagIds) {
      const existingTags = getValues('opt.media.tags') ?? []
      const updatedTags = existingTags.filter(tag => {
        return !lastRemovedTagIds.includes(tag.value)
      })

      setValue('opt.media.tags', updatedTags, { shouldDirty: true })
    }
  }, [getValues, lastRemovedTagIds, setValue])

  // Reset react-hook-form local state on mount and every time the asset has been updated elsewhere
  useEffect(() => {
    if (assetUpdatedPrev.current !== asset?._updatedAt) {
      reset(generateDefaultValues(asset))
      void trigger()
    }
    assetUpdatedPrev.current = asset?._updatedAt
  }, [asset, generateDefaultValues, reset, trigger])

  const footer = (
    <Box padding={3}>
      <Flex justify="space-between">
        {/* Delete button */}
        <Button
          disabled={formUpdating}
          fontSize={1}
          mode="bleed"
          onClick={handleDelete}
          text="Delete"
          tone="critical"
        />

        {/* Submit button */}
        <FormSubmitButton
          disabled={formUpdating || !isDirty || !isValid}
          isValid={isValid}
          lastUpdated={currentAsset?._updatedAt}
          onClick={handleSubmit(onSubmit)}
        />
      </Flex>
    </Box>
  )

  if (!currentAsset) {
    return null
  }

  const detailsProps = {
    control,
    errors,
    formUpdating,
    register,
    setValue,
    assetTagOptions,
    allTagOptions,
    handleCreateTag,
    currentAsset,
    creditLine,
    aiGenerated
  }

  return (
    <Dialog animate footer={footer} header="Asset details" id={id} onClose={handleClose} width={3}>
      {/*
        We reverse direction to ensure the download button doesn't appear (in the DOM) before other tabbable items.
        This ensures that the dialog doesn't scroll down to the download button (which on smaller screens, can sometimes
        be below the fold).
      */}
      <Flex direction={['column-reverse', 'column-reverse', 'row-reverse']}>
        <Box flex={1} marginTop={[5, 5, 0]} padding={4}>
          <>
            {/* Tabs */}
            <TabList gap={2}>
              <Tab
                aria-controls="details-panel"
                disabled={formUpdating}
                id="details-tab"
                label="Details"
                onClick={() => setTabSection('details')}
                selected={tabSection === 'details'}
                size={2}
              />
              {isImageAsset(currentAsset) && (
                <Tab
                  aria-controls="altTexts-panel"
                  disabled={formUpdating}
                  id="altTexts-tab"
                  label="Alt Texts"
                  onClick={() => setTabSection('altTexts')}
                  selected={tabSection === 'altTexts'}
                  tone={errors?.altTexts ? 'critical' : undefined}
                  icon={errors?.altTexts ? WarningOutlineIcon : undefined}
                  size={2}
                />
              )}
              <Tab
                aria-controls="references-panel"
                disabled={formUpdating}
                id="references-tab"
                label={`References${
                  !isLoading && Array.isArray(referringDocuments)
                    ? ` (${referringDocuments.length})`
                    : ''
                }`}
                onClick={() => setTabSection('references')}
                selected={tabSection === 'references'}
                size={2}
              />
            </TabList>

            {/* Form fields */}
            <Box as="form" marginTop={4} onSubmit={handleSubmit(onSubmit)}>
              {/* Deleted notification */}
              {!assetItem && (
                <Card marginBottom={3} padding={3} radius={2} shadow={1} tone="critical">
                  <Text size={1}>This file cannot be found – it may have been deleted.</Text>
                </Card>
              )}

              {/* Hidden button to enable enter key submissions */}
              <button aria-label="Save" style={{ display: 'none' }} tabIndex={-1} type="submit" />

              {/* Panel: details */}
              <TabPanel
                aria-labelledby="details"
                hidden={tabSection !== 'details'}
                id="details-panel"
              >
                {CustomDetails ? (
                  <CustomDetails {...detailsProps} renderDefaultDetails={renderDefaultDetails} />
                ) : (
                  <Details {...detailsProps} />
                )}
              </TabPanel>
              {/* Panel: Alt texts */}
              {isImageAsset(currentAsset) && (
                <TabPanel
                  aria-labelledby="altTexts"
                  hidden={tabSection !== 'altTexts'}
                  id="alt-texts"
                >
                  {altTextsError && (
                    <Stack marginBottom={3}>
                      <Card padding={[3, 3, 4]} radius={2} shadow={1} tone="critical">
                        <Text size={1}>{altTextsError}</Text>
                      </Card>
                    </Stack>
                  )}
                  <Stack gap={2} style={{ height: '55dvh', overflowY: 'auto' }}>
                    {languages.map(language => {
                      const label = language.default
                        ? `${language.title} (Default)`
                        : language.title
                      return (
                        <FormFieldInputText
                          key={language.code}
                          {...register(`altTexts.${language.code}`, {
                            onChange: () => {
                              setTimeout(() => trigger('altTexts'), 0)
                            }
                          })}
                          disabled={formUpdating}
                          error={errors?.altTexts?.[language.code]?.message}
                          label={label}
                          description={language.code}
                          name={`altTexts.${language.code}`}
                          value={currentAsset?.altTexts?.[language.code] || ''}
                        />
                      )
                    })}
                  </Stack>
                </TabPanel>
              )}
              {/* Panel: References */}
              <TabPanel
                aria-labelledby="references"
                hidden={tabSection !== 'references'}
                id="references-panel"
              >
                <Box marginTop={5}>
                  {asset && <DocumentList documents={referringDocuments} isLoading={isLoading} />}
                </Box>
              </TabPanel>
            </Box>
          </>
        </Box>

        <Box flex={1} padding={4}>
          <Box style={{ aspectRatio: '1' }}>
            {/* File */}
            {isFileAsset(currentAsset) && <FileAssetPreview asset={currentAsset} />}

            {/* Image */}
            {isImageAsset(currentAsset) && (
              <Image
                draggable={false}
                $scheme={scheme}
                $showCheckerboard={!currentAsset?.metadata?.isOpaque}
                src={imageDprUrl(currentAsset, { height: 600, width: 600 })}
              />
            )}
          </Box>

          {/* Metadata */}
          {currentAsset && (
            <Box marginTop={4}>
              <AssetMetadata asset={currentAsset} item={assetItem} />
            </Box>
          )}
        </Box>
      </Flex>

      {children}
    </Dialog>
  )
}

export default DialogAssetEdit
