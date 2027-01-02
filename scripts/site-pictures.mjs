// Takes the pictures of the product for the marketing site, in both
// languages, from a demo business with invented people. Needs the local
// Supabase, the app on APP_URL (http://127.0.0.1:3200), and Playwright:
//   SUPABASE_SERVICE_ROLE_KEY=… NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
//     NODE_PATH=<where playwright is installed> node scripts/site-pictures.mjs
import { createRequire } from 'node:module';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error('Only for a local database.');
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const app = process.env.APP_URL ?? 'http://127.0.0.1:3200';
const password = 'pictures-only-123';
const out = new URL('../src/site/shots/', import.meta.url).pathname;

const ok = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};
const ago = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();

const DEMO = {
  he: {
    me: 'דנה לוי', business: 'סטודיו רקיע', currency: 'ILS',
    tags: ['ליד חדש', 'צילום משפחה', 'אישר דיוור'],
    people: [
      ['נועה ברק', '972500000101', 'מעולה. יש תאריך פנוי בשבוע הבא?', 'pending', 2, 3],
      ['יואב שגב', '972500000102', 'קיבלתי, עובר על זה הערב', 'open', 0, 36],
      ['אורי טל', '972500000104', 'אפשר להזיז את הפגישה ליום רביעי?', 'pending', 1, 52],
      ['מיכל אדר', '972500000103', 'איזה כיף לשמוע, תודה מיכל!', 'closed', 0, 140],
      ['שירה גל', '972500000105', 'מתי התמונות יהיו מוכנות?', 'open', 0, 260],
      ['איתי רון', '972500000106', 'שלחתי את הכתובת', 'open', 0, 400],
      ['תמר כהן', '972500000107', 'תודה רבה! נתראה ביום שישי', 'closed', 0, 900],
    ],
    chat: [
      ['customer', 'היי, ראיתי את המודעה שלכם. כמה עולה צילום משפחתי?', 18],
      ['agent', 'היי נועה! צילום בסטודיו עולה 890 ₪ וכולל 20 תמונות ערוכות.', 14],
      ['customer', 'נשמע טוב. אנחנו שלושה ילדים וכלב, זה בסדר?', 11],
      ['agent', 'בטח, כלבים מוזמנים. כדאי להביא חטיף שהוא אוהב 🙂', 8],
      ['customer', 'מעולה. יש תאריך פנוי בשבוע הבא?', 3],
    ],
    pipeline: 'מכירות', stages: ['פנייה חדשה', 'שיחה ראשונה', 'הצעת מחיר', 'סגירה'],
    deals: [['צילום משפחה ברק', 890, 2, 0], ['בוק בת מצווה', 2400, 0, 1], ['צילומי תדמית', 1600, 0, 5], ['צילום מוצרים', 5200, 1, 2], ['צילום היריון', 1100, 1, 4], ['אירוע חברה', 7800, 2, 3], ['חתונה ביוני', 9500, 3, 6]],
    broadcast: ['מבצע ינואר', 'january_offer'],
  },
  en: {
    me: 'Dana Levi', business: 'Skylight Studio', currency: 'USD',
    tags: ['New lead', 'Family photos', 'Agreed to messages'],
    people: [
      ['Nora Bennett', '15550100101', 'Great. Is there a free date next week?', 'pending', 2, 3],
      ['Jonah Segal', '15550100102', 'Got it, I will go over it tonight', 'open', 0, 36],
      ['Owen Tully', '15550100104', 'Can we move the meeting to Wednesday?', 'pending', 1, 52],
      ['Mia Adler', '15550100103', 'So good to hear, thank you Mia!', 'closed', 0, 140],
      ['Sheila Gale', '15550100105', 'When will the photos be ready?', 'open', 0, 260],
      ['Ethan Ross', '15550100106', 'I sent the address', 'open', 0, 400],
      ['Tamara Cole', '15550100107', 'Thank you! See you on Friday', 'closed', 0, 900],
    ],
    chat: [
      ['customer', 'Hi, I saw your ad. How much is a family photo session?', 18],
      ['agent', 'Hi Nora! A studio session is $240 and includes 20 edited photos.', 14],
      ['customer', 'Sounds good. We are three kids and a dog, is that OK?', 11],
      ['agent', 'Of course, dogs are welcome. Bring a treat they like 🙂', 8],
      ['customer', 'Great. Is there a free date next week?', 3],
    ],
    pipeline: 'Sales', stages: ['New enquiry', 'First call', 'Quote sent', 'Closing'],
    deals: [['Bennett family session', 240, 2, 0], ['Birthday album', 680, 0, 1], ['Business portraits', 450, 0, 5], ['Product photos', 1480, 1, 2], ['Maternity session', 320, 1, 4], ['Company event', 2200, 2, 3], ['June wedding', 2900, 3, 6]],
    broadcast: ['January offer', 'january_offer'],
  },
};
const COLORS = ['#0F6FD6', '#8233B8', '#9A4E00', '#1D7531'];

async function remove(email) {
  const old = ok(await db.from('profiles').select('user_id,account_id').eq('email', email).maybeSingle());
  if (!old) return;
  ok(await db.from('accounts').delete().eq('id', old.account_id));
  await db.auth.admin.deleteUser(old.user_id);
}

async function seed(email, demo) {
  const { user } = ok(
    await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: demo.me } }),
  );
  const { account_id } = ok(await db.from('profiles').select('account_id').eq('user_id', user.id).single());
  const own = { account_id, user_id: user.id };
  ok(await db.from('accounts').update({ name: demo.business, default_currency: demo.currency }).eq('id', account_id));
  ok(await db.from('subscriptions').update({ status: 'active', current_period_end: ago(-30_000) }).eq('account_id', account_id));
  ok(await db.from('wallets').update({ balance_micros: 18_400_000 }).eq('account_id', account_id));
  ok(await db.from('whatsapp_config').insert({ ...own, phone_number_id: `demo-${email}`, access_token: 'demo', status: 'connected' }));
  const tags = ok(await db.from('tags').insert(demo.tags.map((name, i) => ({ ...own, name, color: COLORS[i] }))).select());
  const contacts = ok(await db.from('contacts').insert(demo.people.map(([name, phone]) => ({ ...own, name, phone }))).select());
  ok(await db.from('contact_tags').insert(tags.map((tag) => ({ contact_id: contacts[0].id, tag_id: tag.id }))));
  for (const [i, [, , last, status, unread, minutes]] of demo.people.entries()) {
    const conversation = ok(
      await db
        .from('conversations')
        .insert({
          ...own, contact_id: contacts[i].id, status, unread_count: unread, assigned_agent_id: i % 2 ? null : user.id,
          last_message_text: last, last_message_at: ago(minutes), first_inbound_at: ago(minutes + 60), last_inbound_at: ago(minutes),
        })
        .select()
        .single(),
    );
    const chat = i === 0 ? demo.chat : [['customer', last, minutes]];
    ok(
      await db.from('messages').insert(
        chat.map(([sender, text, at]) => ({
          conversation_id: conversation.id, sender_type: sender, sender_id: sender === 'agent' ? user.id : null,
          content_type: 'text', content_text: text, status: 'read', created_at: ago(at),
        })),
      ),
    );
  }
  const pipeline = ok(await db.from('pipelines').insert({ ...own, name: demo.pipeline }).select().single());
  const stages = ok(
    await db.from('pipeline_stages').insert(demo.stages.map((name, position) => ({ pipeline_id: pipeline.id, name, position, color: COLORS[position] }))).select(),
  );
  ok(
    await db.from('deals').insert(
      demo.deals.map(([title, value, stage, person]) => ({
        ...own, title, value, currency: demo.currency, pipeline_id: pipeline.id, stage_id: stages[stage].id, contact_id: contacts[person].id,
      })),
    ),
  );
  const [name, template_name] = demo.broadcast;
  const broadcast = ok(await db.from('broadcasts').insert({ ...own, name, template_name, status: 'sent' }).select().single());
  ok(
    await db.from('broadcast_recipients').insert(
      contacts.map(({ id }, i) => ({
        broadcast_id: broadcast.id, contact_id: id, status: ['replied', 'read', 'read', 'delivered', 'replied', 'read', 'delivered'][i],
        sent_at: ago(1500), delivered_at: ago(1499), read_at: i === 3 || i === 6 ? null : ago(1450 - i * 7), replied_at: i % 4 ? null : ago(1400),
      })),
    ),
  );
  ok(
    await db.from('broadcasts').update({
      total_recipients: 420, sent_count: 418, delivered_count: 409, read_count: 301, replied_count: 44, failed_count: 2,
    }).eq('id', broadcast.id),
  );
  return broadcast.id;
}

// Whenever this runs, the pictures show early afternoon.
const shift = 14 - new Date().getUTCHours();
const daytime = `Etc/GMT${shift > 0 ? '-' : '+'}${Math.abs(shift)}`;

const browser = await chromium.launch();
for (const [locale, demo] of Object.entries(DEMO)) {
  const email = `dana-${locale}@example.com`;
  await remove(email);
  const broadcast = await seed(email, demo);
  const context = await browser.newContext({
    viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2, locale: locale === 'he' ? 'he-IL' : 'en-US', timezoneId: daytime,
  });
  await context.addCookies([{ name: 'sky_crm_locale', value: locale, url: app }]);
  const page = await context.newPage();
  await page.goto(`${app}/login`);
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('button[type=submit]');
  await page.waitForURL('**/dashboard');
  const take = async (name) => {
    await page.waitForTimeout(2500);
    const png = await page.screenshot();
    for (const [suffix, width, quality] of [['', 1760, 80], ['-small', 880, 76]]) {
      await sharp(png).resize({ width }).webp({ quality, smartSubsample: true }).toFile(`${out}${name}-${locale}${suffix}.webp`);
    }
  };
  await page.goto(`${app}/inbox`);
  await page.getByText(demo.people[0][0]).first().click();
  await take('inbox');
  await page.goto(`${app}/pipelines`);
  await take('sales');
  await page.goto(`${app}/broadcasts/${broadcast}`);
  await take('broadcast');
  await context.close();
  await remove(email);
}
// The picture shown when a page of the site is shared: the top of the home page.
for (const locale of Object.keys(DEMO)) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce', locale });
  await page.goto(`${app}${locale === 'en' ? '/en' : '/'}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({
    content: '.site-nav, .site-head > :not(.site-brand), .sky-start, .sky-note, .sky-pause, .sky-chips, .site-offer { display: none !important; } .site-head { justify-content: center; } .site-brand { margin-inline: auto; } .sky { min-height: 630px !important; } .sky h1 { font-size: 62px; margin-top: 6px; max-width: none; }',
  });
  await sharp(await page.screenshot()).png({ palette: true, quality: 90 }).toFile(new URL(`../public/site/og-${locale}.png`, import.meta.url).pathname);
  await page.close();
}
await browser.close();
