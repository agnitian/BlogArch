import React from 'react';
import Image, { type ImageProps } from 'next/image';

type SharedProps = Omit<ImageProps, 'src' | 'alt' | 'width' | 'height' | 'fill'> & {
  src: string;
  alt: string;
};

type FixedImageProps = SharedProps & {
  width: number;
  height: number;
  fill?: false;
};

type FillImageProps = SharedProps & {
  fill: true;
  width?: never;
  height?: never;
};

type OptimizedImageProps = FixedImageProps | FillImageProps;

const DEFAULT_SIZES = '(max-width: 768px) 100vw, (max-width: 1280px) 90vw, 1200px';

const OptimizedImage: React.FC<OptimizedImageProps> = ({
  src,
  alt,
  sizes,
  quality = 80,
  style,
  ...rest
}) => {
  if ('fill' in rest && rest.fill) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes || '100vw'}
        quality={quality}
        style={style}
        {...rest}
      />
    );
  }

  const width = 'width' in rest ? rest.width : 1200;
  const height = 'height' in rest ? rest.height : 630;
  const props = { ...rest } as Omit<FixedImageProps, 'src' | 'alt' | 'width' | 'height'>;
  const safeWidth = width > 0 ? width : 1200;
  const safeHeight = height > 0 ? height : 630;

  return (
    <Image
      src={src}
      alt={alt}
      width={safeWidth}
      height={safeHeight}
      sizes={sizes || DEFAULT_SIZES}
      quality={quality}
      style={{
        aspectRatio: `${safeWidth} / ${safeHeight}`,
        ...style
      }}
      {...props}
    />
  );
};

export default OptimizedImage;
