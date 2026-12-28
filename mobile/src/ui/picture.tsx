import { Image, type ImageProps } from "expo-image";
import { useWindowDimensions, type DimensionValue } from "react-native";
import { pictureUrl } from "~/lib/pictures";
import { color, size } from "~/theme";

// How wide the page's column is on this phone or tablet.
export function useColumn(): { width: number; tablet: boolean } {
  const { width } = useWindowDimensions();
  const tablet = width >= size.tablet;
  return { width: Math.min(width, tablet ? size.tabletColumn : size.column), tablet };
}

// A picture from the website, asked for at the width it is drawn at. Its box is reserved from the
// first moment by its shape (`ratio`, width over height) or its height.
export function Picture({ src, alt, width, ratio = 1, height, contentFit = "cover", style, ...rest }: {
  src: string; alt: string; width: number; ratio?: number; height?: DimensionValue;
} & Omit<ImageProps, "source" | "alt" | "width" | "height">) {
  return (
    <Image source={pictureUrl(src, width)} alt={alt} accessibilityLabel={alt} accessible={!!alt} contentFit={contentFit} transition={120} recyclingKey={src}
      cachePolicy="memory-disk" {...rest}
      style={[{ width: "100%", backgroundColor: color.mist }, height === undefined ? { aspectRatio: ratio } : { height }, style]} />
  );
}
