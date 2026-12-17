import { Box, Flex, Switch } from '@sanity/ui'
import type { Control, FieldPathByValue } from 'react-hook-form'
import { Controller } from 'react-hook-form'

import type { AssetFormData } from '../../types'
import FormFieldInputLabel from '../FormFieldInputLabel'

type Props = {
  control: Control<AssetFormData>
  description?: string
  disabled?: boolean
  error?: string
  label: string
  name: FieldPathByValue<AssetFormData, boolean | undefined>
}

const FormFieldInputSwitch = (props: Props) => {
  const { control, description, disabled, error, label, name } = props

  return (
    <Box>
      {/* Label */}
      <FormFieldInputLabel description={description} error={error} label={label} name={name} />
      {/* Switch */}
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Flex>
            <Switch
              checked={field.value === true}
              disabled={disabled}
              id={name}
              name={name}
              onBlur={field.onBlur}
              onChange={event => field.onChange(event.currentTarget.checked)}
              ref={field.ref}
            />
          </Flex>
        )}
      />
    </Box>
  )
}

export default FormFieldInputSwitch
