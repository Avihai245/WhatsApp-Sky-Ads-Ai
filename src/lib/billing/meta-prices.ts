import { normalizePhone } from '@/lib/whatsapp/phone-utils';
import type { MessageKind } from './plans';

/**
 * Meta's own price for a delivered message, in US dollars, by the country of
 * the number that gets it: [marketing, everything else]. The list of
 * 2027-01-01, before volume discounts and tax. Meta changes it at the start
 * of a quarter: developers.facebook.com/docs/whatsapp/pricing. Used for
 * estimates only; the customer pays Meta directly.
 */
export const META_PRICES_FROM = '2027-01-01';

type Price = [marketing: number, other: number];

const REGIONS: [Price, string[]][] = [
  // North America
  [[0.025, 0.0034], ['1']],
  // Rest of Africa
  [
    [0.0225, 0.004],
    [
      '213', '244', '229', '267', '226', '257', '237', '235', '242', '291', '251', '241', '220',
      '233', '245', '225', '254', '266', '231', '218', '261', '265', '223', '222', '258', '264',
      '227', '250', '221', '232', '252', '211', '249', '268', '255', '228', '216', '256', '260',
      '263',
    ],
  ],
  // Rest of Asia Pacific
  [
    [0.0842, 0.0113],
    ['93', '61', '855', '86', '81', '856', '976', '64', '675', '63', '886', '992', '66', '993', '998', '84'],
  ],
  // Rest of Central and Eastern Europe
  [
    [0.086, 0.0212],
    ['355', '374', '994', '375', '359', '385', '420', '995', '30', '371', '370', '373', '389', '381', '421', '386'],
  ],
  // Rest of Western Europe
  [[0.0592, 0.0171], ['43', '32', '45', '358', '353', '47', '351', '46', '41']],
  // Rest of Latin America. The Dominican Republic, Jamaica and Puerto Rico
  // share +1.
  [
    [0.074, 0.0113],
    [
      '591', '506', '593', '503', '502', '509', '504', '505', '507', '595', '598', '58',
      '1809', '1829', '1849', '1876', '1658', '1787', '1939',
    ],
  ],
  // Rest of Middle East
  [[0.0392, 0.0091], ['973', '962', '961', '967']],
];

const COUNTRIES: Record<string, Price> = {
  '54': [0.0618, 0.026],
  '880': [0.0732, 0.0037],
  '55': [0.0625, 0.0068],
  '56': [0.0889, 0.02],
  '57': [0.0125, 0.002],
  '20': [0.0644, 0.0036],
  '33': [0.0859, 0.03],
  '49': [0.1365, 0.055],
  '852': [0.0732, 0.026],
  '36': [0.086, 0.035],
  '91': [0.009, 0.0012],
  '62': [0.0327, 0.0199],
  '964': [0.0341, 0.0079],
  '972': [0.0353, 0.0053],
  '39': [0.0795, 0.03],
  '76': [0.0604, 0.018],
  '77': [0.0604, 0.018],
  '965': [0.0792, 0.044],
  '60': [0.086, 0.014],
  '52': [0.0397, 0.0085],
  '212': [0.0414, 0.023],
  '977': [0.0732, 0.0034],
  '31': [0.1597, 0.05],
  '234': [0.0516, 0.0067],
  '968': [0.0341, 0.0247],
  '92': [0.0473, 0.015],
  '51': [0.0703, 0.03],
  '48': [0.0366, 0.0122],
  '974': [0.0341, 0.012],
  '40': [0.086, 0.029],
  '7': [0.0802, 0.04],
  '966': [0.0576, 0.0107],
  '65': [0.0732, 0.016],
  '27': [0.0379, 0.0095],
  '34': [0.0707, 0.02],
  '94': [0.0732, 0.002],
  '90': [0.0109, 0.0009],
  '380': [0.086, 0.0298],
  '971': [0.0576, 0.0157],
  '44': [0.0635, 0.022],
  ...Object.fromEntries(REGIONS.flatMap(([price, codes]) => codes.map((code) => [code, price]))),
};
const OTHER: Price = [0.0604, 0.0077];

/** Replies Meta does not charge for, per number and calendar month. */
export const META_FREE_REPLIES = 1_000;

/** In dollars. The longest calling code that fits decides. */
export function metaPrice(phone: string, kind: MessageKind): number {
  const digits = normalizePhone(phone);
  let price = OTHER;
  for (let length = Math.min(4, digits.length); length > 0; length--) {
    const found = COUNTRIES[digits.slice(0, length)];
    if (found) {
      price = found;
      break;
    }
  }
  return price[kind === 'marketing' ? 0 : 1];
}
