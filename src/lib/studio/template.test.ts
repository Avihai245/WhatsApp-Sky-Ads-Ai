import { describe, expect, it } from 'vitest';
import { validateTemplatePayload } from '@/lib/whatsapp/template-validators';
import {
  cleanTemplateName,
  newTemplateName,
  pictureTemplate,
  TEMPLATE_LANGUAGES,
  TEMPLATE_TEXT_MAX,
} from './template';

const form = {
  name: newTemplateName(),
  language: 'he' as const,
  text: ' מבצע השבוע ',
  greet: false,
  buttonText: '',
  buttonUrl: '',
};
const url = 'https://example.com/a.jpg';

describe('a template from a picture', () => {
  it('has the picture on top and the text below', () => {
    const made = pictureTemplate(form, url, 'דנה');
    expect(made).toMatchObject({ header_type: 'image', header_media_url: url, body_text: 'מבצע השבוע' });
    expect(validateTemplatePayload(made).bodyVarCount).toBe(0);
  });

  it.each(TEMPLATE_LANGUAGES)('opens with the name in %s, also with the longest text', (language) => {
    const made = pictureTemplate(
      { ...form, language, greet: true, text: 'a'.repeat(TEMPLATE_TEXT_MAX) },
      url,
      'Dana',
    );
    expect(made.body_text).toMatch(/^\S+ \{\{1\}\},\na/);
    expect(validateTemplatePayload(made).bodyVarCount).toBe(1);
  });

  it('completes the address of the button', () => {
    const button = (buttonUrl: string) =>
      pictureTemplate({ ...form, buttonText: 'לאתר', buttonUrl }, url, 'דנה').buttons;
    expect(button('example.com/sale')).toEqual([{ type: 'URL', text: 'לאתר', url: 'https://example.com/sale' }]);
    expect(button('http://example.com')).toEqual([{ type: 'URL', text: 'לאתר', url: 'http://example.com' }]);
  });

  it('keeps only what Meta accepts in a name', () => {
    expect(cleanTemplateName('Summer Sale-26 מבצע!')).toBe('summer_sale_26_');
    expect(newTemplateName(new Date('2027-01-02T00:00:00Z'), 'ab12cd')).toBe('studio_20270102_ab12');
  });
});
