# becoming.

You are what you eat and do.

A responsive personal wellness journal with meals, movement, hydration, check-ins, optional measurements and personal milestones. The dashboard starts empty. Its totals, history and charts come from the journal you create.

![Desktop overview with an empty journal](docs/desktop.png)

<details><summary>Mobile overview screenshot</summary>

![Mobile overview with bottom navigation](docs/mobile.png)

</details>

## 1. Run the app on your computer

1. Install Node.js 24 LTS and Git. Check both with `node --version` and `git --version`.
2. Extract the source archive. Open a terminal in the **becoming** folder containing `package.json`.
3. Run `npm ci` to install the versions in the lockfile.
4. Run `npm run dev`. Open the local URL printed by Vite, normally http://localhost:3000.
5. With both Supabase variables empty, the header reads **Device journal**. Changes persist in that browser profile on that origin. This mode works without registration. Use a private device. Clearing browser storage removes its journal.
6. Stop the development server with Ctrl+C.

## 2. Connect Supabase for accounts and cross-device use

1. Create a project in the Supabase dashboard. Wait for its database to finish provisioning.
2. Open **SQL Editor → New query**. Paste the entire contents of `supabase/migrations/001_journal.sql` and click **Run**. Apply this initial migration once to a fresh database.
3. Open **Authentication → Sign In / Providers**. Enable email and password. Configure email verification and, for a public release, a delivery provider for verification and password-reset emails.
4. Under **Authentication → URL Configuration**, set the development Site URL to `http://localhost:3000`. Add `http://localhost:3000/` to allowed redirects. After deployment, set the Site URL to the production HTTPS origin and add its exact root URL to allowed redirects. Keep the local URL if you will continue development.
5. Open the project's **Connect** dialog or **Project Settings → API Keys**. Copy the Project URL and the **publishable** key (or legacy **anon** public key).
6. Duplicate `.env.example` as `.env.local`. On macOS/Linux use `cp .env.example .env.local`. In PowerShell use `Copy-Item .env.example .env.local`. Fill in the variables below.
7. Restart `npm run dev`. Choose **Create account**, enter your email and a password of at least eight characters, and confirm your email if prompted. Sign in.
8. Enter your first name, age, height, activity level, goals, measurement preferences and time zone. Weight is optional. Save to open Overview. Returning users go directly to their journal.
9. Sign in to the same hosted origin from another device to access the same account. Cloud data refreshes when you return to the app and once a minute while it is visible. Refresh the page to fetch changes immediately. The browser-only journal is separate and stays on its original origin.
10. To recover access, choose **Reset password** on the sign-in screen, open the email link in your browser and submit a new password.

| Variable               | How to configure it                                                                                                                |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| VITE_SUPABASE_URL      | Supabase project URL. Bundled into the client.                                                                                     |
| VITE_SUPABASE_ANON_KEY | Supabase publishable or legacy anon key. Database access is restricted by user ID and Row Level Security.                          |
| USDA_API_KEY           | Optional server-only FoodData Central key. Register at https://fdc.nal.usda.gov/api-key-signup. Keep this name exactly as written. |

Open Food Facts requires no key. Its search and barcode requests pass through the same server endpoint as USDA queries. Local Vite development and preview load that handler through middleware. Vercel runs it as a Function in production. Manual food entry works independently of either provider. Put credentials only in local environment files and the hosting provider's environment settings. A Supabase service-role or secret key is unnecessary.

## 3. Use your journal

1. **Choose a day.** Use the arrows beside Today, or click the date control to choose a historical date. The dashboard, quick log buttons and journals use the selected date. The Calendar's Today button returns to the current month and day.
2. **Log a meal.** Click **Overview → Log food**. Search for a name or type a packaged food's barcode. Select a result, review its source, quantity and unit, choose the meal category, and save. For homemade dishes, enter the name directly and optionally enter known nutrition. Empty nutrition fields remain unknown. Database nutrient figures retain their reference basis; read the basis alongside each value.
3. **Edit or reuse foods.** Open **Food Journal**. The pencil edits an entry. The bookmark saves it under Favourites. The copy icon opens a new food entry for review. **Custom food** saves a reusable dish, including Moroccan dishes. To repeat a whole meal, select its original date and category under **Repeat a previous meal**, then copy it to the selected journal day.
4. **Record movement.** Choose **Movement → Log activity**. Enter the category, name and minutes. Distance, sets, repetitions, load and notes are optional. Weekly and monthly summaries update after saving.
5. **Record water.** Click **+ 250 ml** on Overview or Hydration. Change the quick glass size in Settings. Use **Hydration → Custom amount** to record a different container, date or time. Edit and delete individual water entries below.
6. **Check in.** Open Calendar, choose a day, then choose **Complete check-in**. **Write reflection** saves a note and marks the check-in complete. Unmarking retains the note. Deleting the check-in removes the note too.
7. **Review progress.** Add a milestone in Progress, set its date and category, then use its checkmark when complete. Overview shows the next outstanding milestone relative to the selected day. Turn on **Show weight history** in Settings to record and chart optional measurements.
8. **Set reminders.** Enable the desired reminder types in Settings and save. Browser notification permission is requested on opt-in. Water reminders use two-hour intervals from 08:00 through 21:59 in your chosen time zone. Daily check-ins appear after 18:00, reflections on Sunday, and milestones on their target date. The page must be open. Browsers can suspend sleeping tabs. In-app notices work when system notifications are unavailable. Disable a reminder type to pause it.
9. **Manage your data.** Settings lets you edit your profile, export your journal as JSON, sign out and permanently delete your account. Account deletion includes its associated database rows. Individual journal entries have a trash button and confirmation. Store exports privately.
10. **Install the PWA.** Open the deployed HTTPS app in a supported browser. In Chrome or Edge, use the install option in the address bar or browser menu. On iPhone, open Safari → Share → Add to Home Screen. Load the production app online once before testing the offline shell. Cloud records require connectivity.

## 4. Check the project

Run these from the project folder.

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm run preview
```

Stop the dev server before previewing on the same port. Use the printed preview URL. On a Linux system with Chromium already installed, run `CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e`. The browser tests start their own isolated servers on ports 3010 and 3011. They exercise an empty device journal, check the signed-out account gate, run automated accessibility checks and regenerate the screenshots.

Vitest runs date and DST, quote, countdown, record and provider normalization checks. The database test executes the real migration against embedded PostgreSQL using PGlite, creates two test identities, exercises authenticated database roles and checks ownership, check-in uniqueness, onboarding persistence and cascading deletion. Test identities exist only in the disposable database. Before opening registration publicly, exercise email confirmation, account recovery, cloud CRUD and concurrent access on your configured Supabase project.

## 5. Push the code to GitHub

1. Sign in to GitHub. Choose **New repository**, name it **becoming**, select visibility and create an empty repository. Leave GitHub's README, license and .gitignore options unselected.
2. In the extracted project folder, initialize Git and stage the source.

   ```sh
   git init -b main
   git add .
   git status --short
   ```

3. Check the staged list. It should include `.env.example`, source, screenshots, tests, the SQL migration and the package lock. Keep private journal exports, credentials, build output and dependencies out of version control. If Git requests your author identity, set `git config user.name "Your Name"` and `git config user.email "your-github-email"` in this repository.
4. Replace YOUR-USERNAME with your GitHub account or organization and run:

   ```sh
   git commit -m "Build becoming wellness journal"
   git remote add origin https://github.com/YOUR-USERNAME/becoming.git
   git push -u origin main
   ```

5. Complete the Git credential manager's browser sign-in if requested. If you use GitHub CLI, run `gh auth login` and `gh auth setup-git` before retrying the push. Reload the repository page to verify the files.
6. For later updates, run the checks above, review `git diff`, stage the intended files, commit and run `git push`.

## 6. Deploy to Vercel

1. In Vercel, choose **Add New → Project**. Connect GitHub and import your new repository.
2. Select **Vite**. The root directory is the folder containing `package.json` (the repository root if you followed the Git steps). Use Node 24.x, install command `npm ci`, build command `npm run build` and output directory `dist`.
3. Add the two public Supabase variables and the optional server-only USDA key in the project's environment settings. Select Production and any preview environments that should use those services. Use a separate Supabase project for development if you need isolated data.
4. Click **Deploy**. Copy the HTTPS URL into Supabase's Site URL and allowed redirects as described in section 2.
5. Open the deployed URL, create a test account, confirm its email, complete onboarding, save one entry and open the same account on a second device. Test search, password recovery and the PWA install menu there. Check the Vercel Function logs if providers are unavailable.
6. Future pushes to the production branch trigger rebuilds. Redeploy after changing VITE-prefixed settings because Vite reads them at build time.

## Architecture and operational limits

- React, strict TypeScript, Vite, Tailwind CSS, React Router, Zustand, Lucide React and Recharts power the interface. Inter fonts are bundled. Routes share journal date selection, record editors and calculation helpers.
- Supabase Auth manages sessions. PostgreSQL stores relational records with ownership constraints and RLS. Profile and preference changes commit together in a database function. Times are stored as instants and grouped using the profile's IANA time zone.
- Vercel Functions keep external API credentials server-side. Search waits for typing to pause, cancels stale client requests, deduplicates results and caches successful responses for five minutes. A per-instance throttle and request timeout protect providers. At higher traffic, add deployment-wide rate limits at the hosting layer.
- A Vite PWA service worker caches static application assets. Personal API responses are excluded. Cloud writes report failures and require an online connection. Device mode uses browser local storage. Export is a JSON download; import and automatic device-to-account migration are outside this release.
- Packaged products support typed barcodes. Camera scanning, AI meal recognition, multi-ingredient recipe calculation, background push, advanced offline synchronization, vision boards and dark mode are future enhancements. Custom foods can represent a homemade dish with nutrition you enter.
- Search availability depends on the external providers. Some food records omit serving sizes or nutrients. Nutrient values are displayed with their original basis. The app does not calculate daily nutrition targets.
- Automated browser checks use Chromium. Perform release checks on Safari/iOS and your intended Android devices. Hosted email delivery, live multi-device synchronization and your Vercel deployment require your own project credentials.

Food search data providers: [USDA FoodData Central](https://fdc.nal.usda.gov/) and [Open Food Facts](https://world.openfoodfacts.org/), whose database is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
