# Emails about the login

Supabase sends them: confirming an address, a new password, a changed address, and the code for the admin area. The texts are in `supabase/templates`, in Hebrew and English.

In the Supabase dashboard of the hosted project:

1. **Authentication → Emails → SMTP Settings**: turn on custom SMTP. Without it Supabase sends only to the members of the Supabase organization, and a few emails an hour.
2. **Authentication → Emails → Templates**: for each file in `supabase/templates`, paste its content and the subject from `supabase/config.toml` (Confirm signup, Reset password, Change email address, Magic Link).
3. **Authentication → URL Configuration**: set Site URL to the address of the site, and add `<address>/**` under Redirect URLs.
4. **Authentication → Providers → Email**: keep "Confirm email" on.

To check: open `/admin`, ask for a code and use it.
