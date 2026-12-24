# SkillFlow

SkillFlow is a mobile-first React, TypeScript and Tailwind CSS app for finding
local skills training. Search, category and fee filters, saved centres, course
details and three-way comparison work in preview mode. Sample listings and all
associated contact details, fees and distances are illustrative, not verified.

## Run locally

```powershell
npm install
npm run dev
```

Check types and create a production build:

```powershell
npm run lint
npm run build
```

## Supabase setup

1. Copy `.env.example` to `.env.local` and set your project URL and anon key.
2. Apply `supabase/migrations/202612230001_skillflow.sql` to your Supabase project.
3. Restart the Vite dev server. Authentication, enquiries, reviews and the
   role-protected admin listing tools use Supabase when configured.
4. Optionally add a Google Maps Embed API key restricted to your deployed
   domains. Without it, verified listings still have Google Maps direction links.
5. Grant `admin` to an approved account through the Supabase SQL editor; do not
   expose service-role keys in this frontend.

The migration enables row-level security across application tables. Public users
can only read verified training centres; admins can manage listings and
verification. Admin roles are assigned out-of-band and cannot be self-selected.

