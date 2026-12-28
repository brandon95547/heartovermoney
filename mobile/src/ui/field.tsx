import { useState } from "react";
import { StyleSheet, TextInput, type TextInputInstance, View, type TextInputProps } from "react-native";
import { color, font, radius, size } from "~/theme";
import { Eye, EyeOff } from "~/ui/icons";
import { IconButton } from "~/ui/press";
import { T } from "~/ui/text";

type Props = TextInputProps & {
  label: string;
  // Shows the label above the field, as Settings and the forms do; otherwise it is the
  // placeholder, and screen readers' name for it.
  above?: boolean; inputRef?: React.Ref<TextInputInstance>; hint?: string; right?: React.ReactNode; height?: number;
};

export function Field({ label, above = false, inputRef, hint, right, height = above ? size.control : size.field, style, multiline, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {above && <T size={12} tone="muted" caps={0.05}>{label}</T>}
      <View>
        <TextInput ref={inputRef} accessibilityLabel={label} accessibilityHint={hint} placeholder={above ? undefined : label} placeholderTextColor={color.muted} selectionColor={color.ink}
          maxFontSizeMultiplier={1.5} multiline={multiline} {...rest}
          onFocus={(e) => { setFocused(true); rest.onFocus?.(e); }} onBlur={(e) => { setFocused(false); rest.onBlur?.(e); }}
          style={[styles.input, multiline ? styles.area : { height }, right ? { paddingRight: 56 } : null, focused && styles.focused, style]} />
        {right && <View style={styles.right} pointerEvents="box-none">{right}</View>}
      </View>
      {hint && <T size={12} tone="muted">{hint}</T>}
    </View>
  );
}

// A password, with an eye that shows or hides what was typed.
export function PasswordField(props: Props) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <Field autoCapitalize="none" autoCorrect={false} {...props} secureTextEntry={!shown}
      right={(
        <IconButton label={shown ? "Hide password" : "Show password"} onPress={() => setShown((s) => !s)}>
          <Icon size={20} color={color.muted} strokeWidth={1.75} />
        </IconButton>
      )} />
  );
}

const styles = StyleSheet.create({
  input: { backgroundColor: color.fog, borderRadius: radius.md, paddingHorizontal: 20, fontFamily: font.regular, fontSize: 16, color: color.ink, borderWidth: 2, borderColor: "transparent" },
  area: { minHeight: 96, paddingTop: 14, paddingBottom: 14, textAlignVertical: "top" },
  focused: { borderColor: "rgba(17,17,17,0.25)" },
  right: { position: "absolute", right: 6, top: 0, bottom: 0, justifyContent: "center" },
});
