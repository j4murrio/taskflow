import { useEffect, useState } from 'react';
import api from '@/api/axios';

interface AuthImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  url: string;
}

export function AuthImage({ url, alt, ...props }: AuthImageProps) {
  const [src, setSrc] = useState<string>();

  useEffect(() => {
    let objectUrl: string;
    api.get(url, { responseType: 'blob' }).then((res) => {
      objectUrl = URL.createObjectURL(res.data);
      setSrc(objectUrl);
    });
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  if (!src) return null;
  return <img src={src} alt={alt} {...props} />;
}
