import { Box, Steps as ChakraSteps } from "@chakra-ui/react";
import * as React from "react";
import Check from "@/app/_icons/check";

export const StepsItem = React.forwardRef(function StepsItem(props, ref) {
  const { title, description, completedIcon, icon, ...rest } = props;
  return (
    <ChakraSteps.Item {...rest} ref={ref}>
      <ChakraSteps.Trigger>
        <ChakraSteps.Indicator
          _complete={{ bg: "bg.muted", color: "fg.subtle" }}
          _current={{
            bg: { base: "purple.600", _dark: "purple.400" },
            color: { base: "white", _dark: "black" },
          }}
        >
          <ChakraSteps.Status
            complete={completedIcon || <Check />}
            incomplete={icon || <ChakraSteps.Number />}
          />
        </ChakraSteps.Indicator>
        <StepInfo title={title} description={description} />
      </ChakraSteps.Trigger>
    </ChakraSteps.Item>
  );
});

const StepInfo = (props) => {
  const { title, description } = props;

  if (title && description) {
    return (
      <Box>
        <ChakraSteps.Title _complete={{ color: "fg.subtle" }}>
          {title}
        </ChakraSteps.Title>
        <ChakraSteps.Description>{description}</ChakraSteps.Description>
      </Box>
    );
  }

  return (
    <>
      {title && (
        <ChakraSteps.Title _complete={{ color: "fg.subtle" }}>
          {title}
        </ChakraSteps.Title>
      )}
      {description && (
        <ChakraSteps.Description>{description}</ChakraSteps.Description>
      )}
    </>
  );
};

export const StepsIndicator = React.forwardRef(
  function StepsIndicator(props, ref) {
    const { icon = <ChakraSteps.Number />, completedIcon } = props;
    return (
      <ChakraSteps.Indicator ref={ref}>
        <ChakraSteps.Status complete={completedIcon} incomplete={icon} />
      </ChakraSteps.Indicator>
    );
  },
);

export const StepsList = ChakraSteps.List;
const StepsRoot = ChakraSteps.Root;
export default StepsRoot;
export const StepsContent = ChakraSteps.Content;
export const StepsCompletedContent = ChakraSteps.CompletedContent;

export const StepsNextTrigger = ChakraSteps.NextTrigger;
export const StepsPrevTrigger = ChakraSteps.PrevTrigger;
