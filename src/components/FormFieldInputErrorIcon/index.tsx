import { ErrorOutlineIcon } from '@sanity/icons/ErrorOutline'
import { Box, Text } from '@sanity/ui'
import { getTheme_v2 } from '@sanity/ui/theme'
import { Tooltip } from '@sanity/ui/tooltip'
import { styled } from 'styled-components'

type Props = {
  error: string
}

const StyledErrorOutlineIcon = styled(ErrorOutlineIcon)(({ theme }) => {
  return {
    color: getTheme_v2(theme).color.avatar.red.bg
  }
})

const FormFieldInputErrorIcon = ({ error }: Props) => {
  return (
    <Text size={1}>
      <Tooltip
        animate
        content={
          <Box padding={2}>
            <Text muted size={1}>
              <StyledErrorOutlineIcon style={{ marginRight: '0.1em' }} />
              {error}
            </Text>
          </Box>
        }
        fallbackPlacements={['top', 'left']}
        placement="right"
        portal
      >
        <StyledErrorOutlineIcon />
      </Tooltip>
    </Text>
  )
}

export default FormFieldInputErrorIcon
