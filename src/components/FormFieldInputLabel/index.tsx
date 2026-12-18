import { Box, Inline, Text } from '@sanity/ui'

import FormFieldInputErrorIcon from '../FormFieldInputErrorIcon'

type Props = {
  description?: string
  error?: string
  label: string
  name: string
}

const FormFieldInputLabel = (props: Props) => {
  const { description, error, label, name } = props

  return (
    <>
      {/* Label */}
      <Box marginY={3}>
        <Inline gap={2}>
          <Text as="label" htmlFor={name} size={1} weight="semibold">
            {label}
          </Text>

          {/* Error icon + tooltip */}
          {error && <FormFieldInputErrorIcon error={error} />}
        </Inline>
      </Box>

      {/* Description */}
      {description && (
        <Box marginY={3}>
          <Text muted size={1}>
            {description}
          </Text>
        </Box>
      )}
    </>
  )
}

export default FormFieldInputLabel
