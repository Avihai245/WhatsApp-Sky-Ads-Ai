import { TEMPLATE_LIMITS, type TemplatePayload } from '@/lib/whatsapp/template-validators';

/** The opening with the customer's name, in the language of the template. */
export const GREETINGS = { he: 'היי', en_US: 'Hi', ar: 'مرحبا', ru: 'Здравствуйте' } as const;
export type TemplateLanguage = keyof typeof GREETINGS;
export const TEMPLATE_LANGUAGES = Object.keys(GREETINGS) as TemplateLanguage[];

export interface PictureTemplate {
  name: string;
  language: TemplateLanguage;
  text: string;
  /** Open with the customer's name. */
  greet: boolean;
  /** Both empty: no button. */
  buttonText: string;
  buttonUrl: string;
}

/** The message, with `name` where the customer's name goes. */
export const pictureTemplateBody = (
  { language, text, greet }: Pick<PictureTemplate, 'language' | 'text' | 'greet'>,
  name: string,
): string => (greet ? `${GREETINGS[language]} ${name},\n${text.trim()}` : text.trim());

/** What is left for the text beside the greeting. */
export const TEMPLATE_TEXT_MAX = TEMPLATE_LIMITS.bodyMaxLength - 24;

/** A name Meta accepts, that no other template of the business has. */
export const newTemplateName = (now = new Date(), id: string = crypto.randomUUID()): string =>
  `studio_${now.toISOString().slice(0, 10).replaceAll('-', '')}_${id.slice(0, 4)}`;

export const cleanTemplateName = (name: string): string =>
  name.toLowerCase().replace(/[\s-]+/g, '_').replace(/[^a-z0-9_]/g, '');

const withScheme = (url: string): string => (/^[a-z]+:\/\//i.test(url) ? url : `https://${url}`);

/** What goes to Meta for approval. */
export function pictureTemplate(
  form: PictureTemplate,
  mediaUrl: string,
  sampleName: string,
): TemplatePayload {
  const buttonText = form.buttonText.trim();
  return {
    name: form.name,
    category: 'Marketing',
    language: form.language,
    header_type: 'image',
    header_media_url: mediaUrl,
    body_text: pictureTemplateBody(form, '{{1}}'),
    buttons: buttonText
      ? [{ type: 'URL', text: buttonText, url: withScheme(form.buttonUrl.trim()) }]
      : undefined,
    sample_values: form.greet ? { body: [sampleName] } : undefined,
  };
}
