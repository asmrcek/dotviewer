import {TextInput} from "../../ui/components/TextInput/TextInput";
import {RefObject} from "react";

////////////////////////////////////////////////////////////////////////////////

/**
 * Utility function for setting new value to our custom TextInput component.
 * This is useful because it guards against non-existing ref.
 *
 * @param textInputRef    React reference to the <TextInput> component
 * @param value           new value to set
 */
export function setTextInputValue (textInputRef: RefObject<TextInput>, value: string)
{
  if (textInputRef && textInputRef.current)
  {
    textInputRef.current.setValue (value);
  }
  else
  {
    console.error (`Cannot set new TextInput value ('${value}') - ref not available.`);
  }
}
