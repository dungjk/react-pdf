import { Font as pdfFont } from '@react-pdf/renderer';
import { Font as libpdfFont } from '@react-pdf/renderer-libpdf';

const mirrorMethod = <
  K extends 'register' | 'registerEmojiSource' | 'registerHyphenationCallback',
>(
  name: K,
) => {
  const original = pdfFont[name].bind(pdfFont);

  pdfFont[name] = ((...args: Parameters<typeof original>) => {
    const result = original(...args);
    (libpdfFont[name] as typeof original)(...args);
    return result;
  }) as (typeof pdfFont)[K];
};

mirrorMethod('register');
mirrorMethod('registerEmojiSource');
mirrorMethod('registerHyphenationCallback');