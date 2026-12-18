import { Box, Card, Flex, Inline, Stack, Switch, Text } from '@sanity/ui'
import type { Control, FieldPathByValue } from 'react-hook-form'
import { Controller } from 'react-hook-form'

import type { AssetFormData } from '../../types'
import FormFieldInputErrorIcon from '../FormFieldInputErrorIcon'

type Props = {
  control: Control<AssetFormData>
  description?: string
  disabled?: boolean
  error?: string
  label: string
  name: FieldPathByValue<AssetFormData, boolean | undefined>
}

// Same layout as Sanity's own boolean field: one bordered row, switch left, label and description right
const FormFieldInputSwitch = (props: Props) => {
  const { control, description, disabled, error, label, name } = props

  return (
    <Card border radius={2} tone={error ? 'critical' : undefined}>
      <Flex>
        {/* Switch */}
        <Box padding={3} style={{ paddingTop: '0.85rem' }}>
          <Controller
            control={control}
            name={name}
            render={({ field }) => (
              <Switch
                checked={field.value === true}
                disabled={disabled}
                id={name}
                name={name}
                onBlur={field.onBlur}
                onChange={event => field.onChange(event.currentTarget.checked)}
                ref={field.ref}
                style={{ margin: -4 }}
              />
            )}
          />
        </Box>

        {/* Label + description */}
        <Box flex={1} paddingY={3} paddingRight={3}>
          <Stack gap={2}>
            <Inline gap={2}>
              <Text as="label" htmlFor={name} size={1} weight="semibold">
                {label}
              </Text>
              {error && <FormFieldInputErrorIcon error={error} />}
            </Inline>
            {description && (
              <Text muted size={1}>
                {description}
              </Text>
            )}
          </Stack>
        </Box>
      </Flex>
    </Card>
  )
}

export default FormFieldInputSwitch
